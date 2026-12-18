import { pool } from '../db/pool.js';
import { HttpError } from '../middleware/error.js';

const toPosInt = (v, fallback) => {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export async function list(req, res) {
  const page = toPosInt(req.query.page, 1);
  const pageSize = Math.min(toPosInt(req.query.pageSize, 20), 100);

  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };

  if (req.query.entityType) add('entity_type = ?', String(req.query.entityType));
  if (req.query.action) add('action = ?', String(req.query.action).toUpperCase());
  if (req.query.actorId) {
    const actorId = Number(req.query.actorId);
    if (!Number.isInteger(actorId)) throw new HttpError(400, 'Invalid actorId');
    add('actor_id = ?', actorId);
  }
  for (const [key, sql] of [['from', 'created_at >= ?'], ['to', 'created_at < ?']]) {
    if (req.query[key]) {
      if (Number.isNaN(Date.parse(req.query[key]))) throw new HttpError(400, `Invalid ${key} date`);
      add(sql, req.query[key]);
    }
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    await pool.query(`SELECT count(*)::int AS n FROM audit_logs ${whereSql}`, params)
  ).rows[0].n;

  const { rows } = await pool.query(
    `SELECT id, actor_id, actor_name, action, entity_type, entity_id, entity_label,
            before_data, after_data, created_at
       FROM audit_logs ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, (page - 1) * pageSize],
  );

  res.json({ rows, total, page, pageSize });
}