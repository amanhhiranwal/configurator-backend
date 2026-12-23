import { pool } from '../db/pool.js';

export async function listNotifications(req, res) {
  const list = await pool.query(
    'SELECT id, message, link, read_at, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
    [req.user.id],
  );
  const count = await pool.query(
    'SELECT COUNT(*)::int AS unread FROM notifications WHERE user_id = $1 AND read_at IS NULL',
    [req.user.id],
  );
  res.json({ items: list.rows, unread: count.rows[0].unread });
}

export async function markNotificationsRead(req, res) {
  const id = Number(req.body?.id) || null;
  await pool.query(
    'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND ($2::int IS NULL OR id = $2::int)',
    [req.user.id, id],
  );
  res.sendStatus(204);
}