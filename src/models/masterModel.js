import { pool } from '../db/pool.js';
import { usage } from '../masters/usage.js';
// All identifiers below come from masters/registry.js (never from the request), so interpolating them is safe.

function selectSql(master) {
  const extra = (master.links || []).map(
    (l) => `COALESCE((SELECT array_agg(j.${l.targetColumn} ORDER BY j.${l.targetColumn})
                      FROM ${l.joinTable} j WHERE j.${l.ownerColumn} = t.id), '{}') AS ${l.name}`,
  );
  return `SELECT t.*${extra.length ? ', ' + extra.join(', ') : ''} FROM ${master.table} t`;
}

async function saveLinks(client, master, id, body) {
  for (const l of master.links || []) {
    if (!Array.isArray(body[l.name])) continue;
    const ids = [...new Set(body[l.name].map(Number).filter(Number.isInteger))];
    await client.query(`DELETE FROM ${l.joinTable} WHERE ${l.ownerColumn} = $1`, [id]);
    if (ids.length) {
      await client.query(
        `INSERT INTO ${l.joinTable} (${l.ownerColumn}, ${l.targetColumn}) SELECT $1, UNNEST($2::int[])`,
        [id, ids],
      );
    }
  }
}

async function inTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function list(master, { activeOnly = false } = {}) {
  const where = activeOnly ? 'WHERE t.is_active = TRUE' : '';
  const order = master.orderBy
    .split(',')
    .map((c) => `t.${c.trim()}`)
    .join(', ');
  const { rows } = await pool.query(`${selectSql(master)} ${where} ORDER BY ${order}`);
  return rows;
}

const defaultOrder = (master) =>
  master.orderBy
    .split(',')
    .map((c) => `t.${c.trim()}`)
    .join(', ');

export async function listPaged(
  master,
  { search = '', sort, dir, page = 1, pageSize = 10 } = {},
) {
  const params = [];
  let where = '';

  const q = search.trim();
  const searchable = master.fields.filter((f) => f.type !== 'boolean' && !f.hideInTable);
  if (q && searchable.length) {
    params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
    where = `WHERE (${searchable.map((f) => `t.${f.name}::text ILIKE $1`).join(' OR ')})`;
  }

  const sortable = new Set(['id', ...master.fields.map((f) => f.name)]);
  const direction = dir === 'desc' ? 'DESC' : 'ASC';
  const order = sortable.has(sort) ? `t.${sort} ${direction}, t.id ASC` : defaultOrder(master);

  const {
    rows: [{ total }],
  } = await pool.query(`SELECT COUNT(*)::int AS total FROM ${master.table} t ${where}`, params);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages); // last row of last page deleted -> step back
  const { rows } = await pool.query(
    `${selectSql(master)} ${where} ORDER BY ${order} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, (current - 1) * pageSize],
  );
  return { rows, total, page: current, pageSize };
}

export async function findById(master, id) {
  const { rows } = await pool.query(`${selectSql(master)} WHERE t.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function create(master, values, body) {
  const cols = Object.keys(values);
  const id = await inTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO ${master.table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
      cols.map((c) => values[c]),
    );
    await saveLinks(client, master, rows[0].id, body);
    return rows[0].id;
  });
  return findById(master, id);
}

// Returns null when the row does not exist.
export async function update(master, id, values, body) {
  const cols = Object.keys(values);
  const found = await inTransaction(async (client) => {
    if (cols.length) {
      const { rowCount } = await client.query(
        `UPDATE ${master.table} SET ${cols.map((c, i) => `${c} = $${i + 1}`).join(', ')} WHERE id = $${cols.length + 1}`,
        [...cols.map((c) => values[c]), id],
      );
      if (!rowCount) return false;
    } else if (
      !(await client.query(`SELECT 1 FROM ${master.table} WHERE id = $1`, [id])).rowCount
    ) {
      return false;
    }
    await saveLinks(client, master, id, body);
    return true;
  });
  return found ? findById(master, id) : null;
}

export async function countUsage(masterKey, id) {
  const sql = usage[masterKey];
  if (!sql) return 0;
  const { rows } = await pool.query(sql, [id]);
  return rows[0].n;
}

export const remove = (master, id) =>
  pool.query(`DELETE FROM ${master.table} WHERE id = $1`, [id]).then((r) => r.rowCount > 0);
