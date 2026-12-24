import { pool } from '../db/pool.js';

const LIST_COLS = `c.id, c.status, c.first_name, c.last_name, c.email, c.institution, c.location,
  c.total_students, c.total_modules, c.total_labs, c.subtotal, c.gst_amount, c.total, c.created_at, c.created_by`;

// ownerId = null -> all rows (admins); otherwise only that user's rows.
export const list = (ownerId = null) =>
  pool
    .query(
      `SELECT ${LIST_COLS}, u.name AS created_by_name,
         ARRAY(SELECT m->>'name' FROM jsonb_array_elements(c.quote->'modules') m) AS module_names
       FROM configurations c LEFT JOIN users u ON u.id = c.created_by
       WHERE ($1::int IS NULL OR c.created_by = $1)
       ORDER BY c.created_at DESC LIMIT 200`,
      [ownerId],
    )
    .then((r) => r.rows);

export const findById = (id) =>
  pool
    .query(
      `SELECT c.*, r.name AS role, b.name AS board, t.name AS timeline, u.name AS created_by_name
       FROM configurations c
       LEFT JOIN roles r ON r.id = c.role_id
       LEFT JOIN boards b ON b.id = c.board_id
       LEFT JOIN timelines t ON t.id = c.timeline_id
       LEFT JOIN users u ON u.id = c.created_by
       WHERE c.id = $1`,
      [id],
    )
    .then((r) => r.rows[0] ?? null);

export async function create({ customer: c, state, quote, createdBy }) {
  const { rows } = await pool.query(
    `INSERT INTO configurations
       (first_name, last_name, email, phone, role_id, institution, school_domain, board_id, location, timeline_id, comments,
        total_students, total_modules, total_labs, subtotal, gst_percent, gst_amount, total, state, quote, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
     RETURNING id`,
    [
      c.first_name.trim(),
      c.last_name?.trim() || null,
      c.email.trim(),
      c.phone?.trim() || null,
      c.role_id || null,
      c.institution.trim(),
      c.school_domain?.trim() || null,
      c.board_id || null,
      c.location?.trim() || null,
      c.timeline_id || null,
      c.comments?.trim() || null,
      quote.total_students,
      quote.total_modules,
      quote.total_labs,
      quote.subtotal,
      quote.gst_percent,
      quote.gst_amount,
      quote.total,
      JSON.stringify(state),
      JSON.stringify(quote),
      createdBy,
    ],
  );
  return rows[0].id;
}

export const ensureShareId = (id, shareId) =>
  pool
    .query(
      `UPDATE configurations
       SET share_id = COALESCE(share_id, $2),
           status = CASE WHEN status = 'submitted' THEN 'shared' ELSE status END
       WHERE id = $1 RETURNING share_id`,
      [id, shareId],
    )
    .then((r) => r.rows[0].share_id);

export const clearShareId = (id) =>
  pool.query(
    `UPDATE configurations
     SET share_id = NULL,
         status = CASE WHEN status = 'shared' THEN 'submitted' ELSE status END
     WHERE id = $1`,
    [id],
  );