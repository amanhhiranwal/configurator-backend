import { pool } from '../db/pool.js';

async function inTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query(result === false ? 'ROLLBACK' : 'COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export const replaceToken = (userId, tokenHash, ttlMinutes) =>
  inTransaction(async (c) => {
    await c.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
    await c.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, now() + make_interval(mins => $3))`,
      [userId, tokenHash, ttlMinutes],
    );
    return true;
  });

export const consumeAndSetPassword = (tokenHash, passwordHash) =>
  inTransaction(async (c) => {
    const { rows } = await c.query(
      `UPDATE password_reset_tokens SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING user_id`,
      [tokenHash],
    );
    if (!rows.length) return false;
    const { rowCount } = await c.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2 AND is_active',
      [passwordHash, rows[0].user_id],
    );
    if (!rowCount) return false;
    await c.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [rows[0].user_id]);
    return true;
  });