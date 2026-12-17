import { pool } from '../db/pool.js';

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

export const remove = (master, id) =>
  pool.query(`DELETE FROM ${master.table} WHERE id = $1`, [id]).then((r) => r.rowCount > 0);
