import { pool } from '../db/pool.js';

const SENSITIVE_KEYS = ['password', 'password_hash', 'passwordHash', 'token', 'reset_token'];

function sanitize(data) {
  if (!data || typeof data !== 'object') return null;
  const copy = { ...data };
  for (const key of SENSITIVE_KEYS) delete copy[key];
  return copy;
}

// Audit fail ho jaye to bhi asli kaam (create/update/delete) fail nahi hona chahiye,
// isliye error sirf console mein log hota hai.
export async function logAudit({
  actor,
  action,
  entityType,
  entityId,
  entityLabel = null,
  before = null,
  after = null,
}) {
  try {
    await pool.query(
      `INSERT INTO audit_logs
         (actor_id, actor_name, action, entity_type, entity_id, entity_label, before_data, after_data)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        actor?.id ?? null,
        actor?.name || actor?.email || null,
        action,
        entityType,
        String(entityId),
        entityLabel,
        sanitize(before),
        sanitize(after),
      ],
    );
  } catch (err) {
    console.error('audit log failed', err);
  }
}