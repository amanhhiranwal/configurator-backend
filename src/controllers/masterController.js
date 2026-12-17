import { masters } from '../masters/registry.js';
import { buildValues } from '../masters/validate.js';
import { HttpError } from '../middleware/error.js';
import * as masterModel from '../models/masterModel.js';
import { masterListView, masterMetaView, masterRowView } from '../views/masterView.js';

const getMaster = (req) => {
  const m = Object.hasOwn(masters, req.params.master) ? masters[req.params.master] : null;
  if (!m) throw new HttpError(404, `Unknown master "${req.params.master}"`);
  return m;
};

const parseId = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Invalid id');
  return id;
};

export const meta = (_req, res) => res.json(masterMetaView());

export async function list(req, res) {
  const rows = await masterModel.list(getMaster(req), { activeOnly: req.query.active === 'true' });
  res.json(masterListView(rows));
}

export async function get(req, res) {
  const m = getMaster(req);
  const row = await masterModel.findById(m, parseId(req));
  if (!row) throw new HttpError(404, `${m.singular} not found`);
  res.json(masterRowView(row));
}

export async function create(req, res) {
  const m = getMaster(req);
  const values = buildValues(m, req.body || {}, { partial: false });
  res.status(201).json(masterRowView(await masterModel.create(m, values, req.body || {})));
}

export async function update(req, res) {
  const m = getMaster(req);
  const values = buildValues(m, req.body || {}, { partial: true });
  const row = await masterModel.update(m, parseId(req), values, req.body || {});
  if (!row) throw new HttpError(404, `${m.singular} not found`);
  res.json(masterRowView(row));
}

export async function remove(req, res) {
  const m = getMaster(req);
  if (!(await masterModel.remove(m, parseId(req))))
    throw new HttpError(404, `${m.singular} not found`);
  res.status(204).end();
}
