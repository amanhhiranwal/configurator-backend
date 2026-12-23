import { pool } from "../db/pool.js";

const SELECT = `SELECT p.id, p.configuration_id, p.amount, p.status, p.created_at, c.institution, c.created_by AS owner_id
    FROM proposals p JOIN configurations c ON c.id = p.configuration_id`;

export const list = (ownerId = null) => 
    pool 
        .query(`${SELECT} WHERE ($1::int IS NULL OR c.created_by = $1) ORDER BY p.created_at DESC LIMIT 200`, [ownerId])
        .then((r)=>r.rows);

export const findById = (id) => 
    pool.query(`${SELECT} WHERE p.id = $1`, [id]).then((r)=> r.rows[0] ?? null);

export async function create({ configurationId, amount, createdBy }){
    const {rows} = await pool.query(
        `INSERT INTO proposals (configuration_id, amount, created_by) VALUES ($1, $2, $3)
        ON CONFLICT (configuration_id) DO UPDATE SET configuration_id = EXCLUDED.configuration_id RETURNING id`,
        [configurationId, amount, createdBy],
    );
    return findById(rows[0].id);
}

export const setStatus = (id, status) =>
    pool.query('UPDATE proposals SET status = $2 WHERE id = $1', [id, status]);

export const findForPdf = (id) =>
  pool
    .query(
      `SELECT p.id, p.configuration_id, p.created_at, p.pdf, c.created_by AS owner_id,
         u.name AS prepared_name, u.email AS prepared_email
       FROM proposals p
       JOIN configurations c ON c.id = p.configuration_id
       LEFT JOIN users u ON u.id = p.created_by
       WHERE p.id = $1`,
      [id],
    )
    .then((r) => r.rows[0] ?? null);

export const savePdf = (id, pdf) =>
  pool.query('UPDATE proposals SET pdf = $2 WHERE id = $1', [id, pdf]);