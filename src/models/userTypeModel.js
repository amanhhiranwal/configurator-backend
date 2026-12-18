import { pool } from '../db/pool.js';
import { USER_TYPES } from '../config/auth.config.js';

// Upsert the user types from auth.config.js into the user_types table.
// Types that exist in the DB but not in the config are left alone (users may still reference them) but reported.
export async function syncUserTypes(db = pool) {
  for (const [name, id] of Object.entries(USER_TYPES)) {
    await db.query(
      `INSERT INTO user_types (id, name) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
      [id, name],
    );
  }
  const { rows } = await db.query('SELECT id, name FROM user_types ORDER BY id');
  const stale = rows.filter((r) => USER_TYPES[r.name] !== r.id);
  if (stale.length)
    console.warn(
      'user_types rows not in auth.config.js:',
      stale.map((r) => `${r.id}:${r.name}`).join(', '),
    );
  return rows;
}

export const listUserTypes = () =>
  pool.query('SELECT id, name FROM user_types ORDER BY id').then((r) => r.rows);
