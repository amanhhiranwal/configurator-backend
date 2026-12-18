import { pool } from '../db/pool.js';

const SELECT = `SELECT u.*, t.name AS user_type
                FROM users u JOIN user_types t ON t.id = u.user_type_id`;

export const findById = (id) =>
  pool.query(`${SELECT} WHERE u.id = $1`, [id]).then((r) => r.rows[0] ?? null);

export const findByEmail = (email) =>
  pool.query(`${SELECT} WHERE lower(u.email) = lower($1)`, [email]).then((r) => r.rows[0] ?? null);

export const list = () => pool.query(`${SELECT} ORDER BY u.id`).then((r) => r.rows);

export async function create({ name, email, passwordHash, userTypeId }) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, user_type_id) VALUES ($1, $2, $3, $4) RETURNING id`,
    [name, email, passwordHash, userTypeId],
  );
  return findById(rows[0].id);
}

const UPDATABLE = new Set(['name', 'email', 'password_hash', 'user_type_id', 'is_active']);

export async function update(id, fields) {
  const cols = Object.keys(fields).filter((c) => UPDATABLE.has(c));
  if (!cols.length) return findById(id);
  const { rowCount } = await pool.query(
    `UPDATE users SET ${cols.map((c, i) => `${c} = $${i + 1}`).join(', ')} WHERE id = $${cols.length + 1}`,
    [...cols.map((c) => fields[c]), id],
  );
  return rowCount ? findById(id) : null;
}

export const remove = (id) =>
  pool.query('DELETE FROM users WHERE id = $1', [id]).then((r) => r.rowCount > 0);

export const touchLogin = (id) =>
  pool.query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);

export const countActiveAdmins = (adminTypeId) =>
  pool
    .query('SELECT count(*)::int AS n FROM users WHERE user_type_id = $1 AND is_active', [
      adminTypeId,
    ])
    .then((r) => r.rows[0].n);
