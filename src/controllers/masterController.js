import { masters } from '../masters/registry.js';
import { buildValues } from '../masters/validate.js';
import { HttpError } from '../middleware/error.js';
import * as masterModel from '../models/masterModel.js';
import { masterListView, masterMetaView, masterRowView } from '../views/masterView.js';
import { logAudit } from '../services/auditService.js';

const labelOf = (m, row) => row?.[m.displayField] ?? null;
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

const toPosInt = (v, fallback) => {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export async function list(req, res) {
  const m = getMaster(req);

  if (req.query.page !== undefined) {
    const result = await masterModel.listPaged(m, {
      search: typeof req.query.search === 'string' ? req.query.search : '',
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      dir: req.query.dir === 'desc' ? 'desc' : 'asc',
      page: toPosInt(req.query.page, 1),
      pageSize: Math.min(toPosInt(req.query.pageSize, 10), 100),
    });
    return res.json({ ...result, rows: masterListView(result.rows) });
  }

  const rows = await masterModel.list(m, { activeOnly: req.query.active === 'true' });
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
  const row = await masterModel.create(m, values, req.body || {});
  await logAudit({
    actor: req.user,
    action: 'CREATE',
    entityType: req.params.master,
    entityId: row.id,
    entityLabel: labelOf(m, row),
    after: row,
  });
  res.status(201).json(masterRowView(row));
}

export async function update(req, res) {
  const m = getMaster(req);
  const id = parseId(req);
  const values = buildValues(m, req.body || {}, { partial: true });
  const before = await masterModel.findById(m, id);
  const row = await masterModel.update(m, id, values, req.body || {});
  if (!row) throw new HttpError(404, `${m.singular} not found`);
  await logAudit({
    actor: req.user,
    action: 'UPDATE',
    entityType: req.params.master,
    entityId: id,
    entityLabel: labelOf(m, row),
    before,
    after: row,
  });
  res.json(masterRowView(row));
}

export async function remove(req, res) {
  const m = getMaster(req);
  const id = parseId(req);

  const inUse = await masterModel.countUsage(req.params.master, id);
  if (inUse > 0) {
    throw new HttpError(
      409,
      `This ${m.singular.toLowerCase()} is used by ${inUse} saved configuration${inUse === 1 ? '' : 's'} and cannot be deleted. Mark it inactive instead.`,
    );
  }

  const before = await masterModel.findById(m, id);
  if (!(await masterModel.remove(m, id))) throw new HttpError(404, `${m.singular} not found`);
  await logAudit({
    actor: req.user,
    action: 'DELETE',
    entityType: req.params.master,
    entityId: id,
    entityLabel: labelOf(m, before),
    before,
  });
  res.status(204).end();
}