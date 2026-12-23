import { pool } from '../db/pool.js';

export async function notify({ userId, type, message, link = null, dedupeKey = null }) {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, type, message, link, dedupe_key)
        VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, dedupe_key) DO NOTHING`,
      [userId, type, message, link, dedupeKey],
    );
  } catch (e) {
    console.error('notify failed', e);
  }
}
