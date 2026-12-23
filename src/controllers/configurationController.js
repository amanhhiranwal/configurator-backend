import { PERMISSIONS } from '../config/auth.config.js';
import { can } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import * as catalogModel from '../models/catalogModel.js';
import * as configurationModel from '../models/configurationModel.js';
import { calculateQuote } from '../services/pricingService.js';
import {
  configurationCreatedView,
  configurationDetailView,
  configurationListView,
} from '../views/configurationView.js';
import {notify} from '../services/notificationService.js';
import { pool } from '../db/pool.js';

const seesAll = (req) => can(req, PERMISSIONS.CONFIGURATIONS_READ_ALL);

export async function list(req, res) {
  res.json(configurationListView(await configurationModel.list(seesAll(req) ? null : req.user.id)));
}

export async function get(req, res) {
  const row = await configurationModel.findById(Number(req.params.id) || 0);
  const isOwner = Boolean(row) && Number(row.created_by) === Number(req.user.id);

  // 404 (not 403) for someone else's quote so ids can't be probed
  if (!row || (!seesAll(req) && !isOwner))
    throw new HttpError(404, 'Configuration not found');

  if (row.created_by && !isOwner) {
    await notify({
      userId: row.created_by,
      type: 'config_viewed',
      message: 'Someone viewed your configuration',
      link: `/quotes/${row.id}`,
      dedupeKey: `view:${row.id}:${req.user.id}:${new Date().toISOString().slice(0, 10)}`,
    });
  }

  res.json(configurationDetailView(row));
}

export async function create(req, res) {
  const state = req.body?.state;
  if (!state || typeof state !== 'object') throw new HttpError(400, 'state is required');
  const c = state.customer || {};

  const errors = {};
  if (!String(c.first_name || '').trim()) errors.first_name = 'First name is required';
  if (!/^\S+@\S+\.\S+$/.test(String(c.email || ''))) errors.email = 'A valid email is required';
  if (!String(c.institution || '').trim()) errors.institution = 'Institution name is required';
  if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);

  const finishes = state.labs?.finishes;
  if (Array.isArray(finishes)){
    const ids = finishes.map((f) => Number(f?.id) || 0);
    const { rows } = await pool.query(
      'SELECT id, name FROM finishes WHERE id = ANY($1::int[]) AND is_active', [ids],
    );
    const names = new Map(rows.map((r) => [r.id, r.name]));
    state.labs.finishes = ids.map((id) => (names.has(id) ? { id, name:names.get(id)} : null));
  }
  
  const quote = calculateQuote(state, await catalogModel.loadPricingCatalog());
  if (!quote.total_students) throw new HttpError(400, 'Add at least one student');
  if (!quote.total_modules) throw new HttpError(400, 'Select at least one module');

  const id = await configurationModel.create({ customer: c, state, quote, createdBy: req.user.id });
  res.status(201).json(configurationCreatedView(id, quote));
}
