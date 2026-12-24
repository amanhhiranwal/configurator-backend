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

const DRAFT_COLS = [
  'first_name', 'last_name', 'email', 'phone', 'role_id', 'institution', 'school_domain',
  'board_id', 'location', 'timeline_id', 'comments', 'total_students', 'total_modules',
  'total_labs', 'subtotal', 'gst_percent', 'gst_amount', 'total', 'state', 'quote',
];

const params = (from) => DRAFT_COLS.map((_, i) => `$${i+ from}`).join(', ');

async function draftValues(req) {
  const state = req.body?.state;
  if(!state?.customer) throw new HttpError(400, 'state is required');
  const c = state.customer;
  const q = calculateQuote(state, await catalogModel.loadPricingCatalog());
  const text = (v) => String(v ?? '').trim();
  const num = (v) => Number(v) || 0;
  const ref = (v) => Number(v) || null;

  return [
    text(c.first_name), text(c.last_name), text(c.mail), text(c.phone), ref(c.role_id),
    text(c.istitution), text(c.school_domain), ref(c.board_id), text(c.location),
    ref(c.timeline_id), text(c.comments), num(q.total_students), num(q.total_modules),
    num(q.total_labs), num(q.subtotal), num(q.gst_percent), num(q.gst_amount), num(q.total),
    JSON.stringify(state), JSON.stringify(q),
  ];
}

export async function createDraft(req, res) {
  const { rows } = await pool.query(
    `INSERT INTO configurations (status, created_by, ${DRAFT_COLS})
    VALUES ('draft', $1, ${params(2)}) RETURNING id`,
    [req.user.id, ...(await draftValues(req))],
  );
  res.status(201).json(rows[0]);
}

export async function updateDraft(req, res) {
  const id = Number(req.params.id) || 0;
  const { rowCount } = await pool.query(
    `UPDATE configurations SET (${DRAFT_COLS}) = (${params(3)})
    WHERE id = $1 AND created_by = $2 AND status = 'draft'`,
    [id, req.user.id, ...(await draftValues(req))],
  );
  if (!rowCount) throw new HttpError(404, 'Draft not found');
  res.json({ id });
}

export async function getDraft(req, res) {
  const { rows } = await pool.query(
    `SELECT id, state FROM configurations
    WHERE id = $1 AND created_by = $2 AND status = 'draft'`,
    [Number(req.params.id) || 0, req.user.id],
  );
  if (!rows[0]) throw new HttpError(404, 'Draft not found');
  res.json(rows[0]);
}

export async function deleteDraft(req,res) {
  await pool.query(
    `Delete FROM configurations WHERE id = $1 AND created_by = $2 AND status = 'draft'`,
    [Number(req.params.id) || 0, req.user.id],
  );
  res.status(204).end();
} 