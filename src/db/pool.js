import pg from 'pg';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://localhost:5432/configurator',
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL error', err);
});
