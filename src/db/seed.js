import { pool } from './pool.js';
import { USER_TYPES } from '../config/auth.config.js';
import { syncUserTypes } from '../models/userTypeModel.js';
import * as userModel from '../models/userModel.js';
import { createUser, validatePassword } from '../services/userService.js';

// Values marked "from Figma" were read from the Configurator-Makerspace prototype.
// Values marked "assumed" are sensible placeholders — edit them via the Masters UI.

const modules = [
  // name, recommended students/kit (Figma), curated grades (Figma grade matrix)
  ['Puppetry', 4, [1, 2, 3, 4]],
  ['Origami', null, [4, 5, 6, 7, 8]],
  ['Resin Art', null, []], // grade range not legible in the prototype — set in UI
  ['Wood Working', 3, range(1, 12)],
  ['Build & Fabricate', null, range(5, 12)],
  ['Stop Motion Animation', null, [1, 2, 3, 4]],
  ['AR / VR', 4, range(3, 12)],
  ['Vinyl Art', null, range(1, 12)],
  ['Print & Packaging', null, range(1, 12)],
  ['Sublimation Printing', null, range(5, 12)],
];

function range(a, b) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const n of range(1, 12)) {
      await client.query(
        `INSERT INTO grades (grade_number, name) VALUES ($1, $2) ON CONFLICT (grade_number) DO NOTHING`,
        [n, `Grade ${n}`],
      );
    }

    for (const [i, [name, rec, grades]] of modules.entries()) {
      const { rows } = await client.query(
        `INSERT INTO modules (name, slug, recommended_students_per_kit, sort_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [name, slugify(name), rec, (i + 1) * 10],
      );
      for (const g of grades) {
        await client.query(
          `INSERT INTO module_grades (module_id, grade_id)
           SELECT $1, id FROM grades WHERE grade_number = $2
           ON CONFLICT DO NOTHING`,
          [rows[0].id, g],
        );
      }
    }

    // PLACEHOLDER kit prices (₹ per kit) for the three modules used in the prototype's sample quote.
    // Other modules stay NULL ("price not set") until entered in Masters → Modules.
    const kitPrices = { Puppetry: 18000, 'Wood Working': 6000, 'AR / VR': 9000 };
    for (const [name, price] of Object.entries(kitPrices)) {
      await client.query(
        `UPDATE modules SET kit_unit_price = $1 WHERE name = $2 AND kit_unit_price IS NULL`,
        [price, name],
      );
    }

    for (const n of [1, 2, 3, 4, 5]) {
      await client.query(
        `INSERT INTO kit_ratios (students_per_kit, label) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [n, `1 kit per ${n} student${n > 1 ? 's' : ''}`],
      );
    }

    const training = [
      [
        'On-site training',
        'on_site',
        'Our trainers visit your campus. Flat workshop fee per module.',
        90000,
        'session',
        10,
      ],
      [
        'Off-site training',
        'off_site',
        'Teachers train at a Makerspace Masters facility. Priced per teacher.',
        14000,
        'teacher',
        20,
      ],
    ];
    for (const [name, code, description, price, unit, sort] of training) {
      await client.query(
        `INSERT INTO training_modes (name, code, description, price, price_unit, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (code) DO NOTHING`,
        [name, code, description, price, unit, sort],
      );
    }

    const labItems = [
      [
        'Outer Wall',
        'outer_wall',
        'Wall color, graphic and lab name sign for the wall facing the corridor.',
        10,
      ],
      ['Theme Door', 'theme_door', 'Themed door for the lab entrance.', 20], // assumed description
      [
        'Internal Theme',
        'internal_theme',
        'Internal room theme, graphics and furniture layout.',
        30,
      ], // assumed description
    ];
    for (const [name, code, description, sort] of labItems) {
      await client.query(
        `INSERT INTO lab_config_items (name, code, description, sort_order)
         VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO NOTHING`,
        [name, code, description, sort],
      );
    }

    // assumed option lists (only "Principal", "CBSE", "3–6 months" appear in the prototype)
    const lists = {
      roles: ['Principal', 'Vice Principal', 'Director', 'Administrator', 'Teacher', 'Other'],
      boards: ['CBSE', 'ICSE', 'IB', 'IGCSE', 'State Board', 'Other'],
      timelines: ['Immediately', '1–3 months', '3–6 months', '6–12 months', 'More than 12 months'],
    };
    for (const [table, names] of Object.entries(lists)) {
      for (const [i, name] of names.entries()) {
        await client.query(
          `INSERT INTO ${table} (name, sort_order) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING`,
          [name, (i + 1) * 10],
        );
      }
    }

    const settings = [
      ['gst_percent', '18', 'GST applied to the subtotal'],
      ['free_faculty_sessions', '2', 'Faculty training sessions included in the cost'],
      ['default_rooms', '2', 'Default rooms allocated'],
      ['default_students_per_room', '100', 'Default students per room'],
      ['default_workstations_per_room', '15', 'Default workstations per room'],
      [
        'max_modules_per_room',
        '2',
        'Most modules that fit in one lab room (3 modules => at least 2 rooms)',
      ],
    ];
    for (const [key, value, description] of settings) {
      await client.query(
        `INSERT INTO settings (key, value, description) VALUES ($1,$2,$3) ON CONFLICT (key) DO NOTHING`,
        [key, value, description],
      );
    }

    await client.query('COMMIT');
    console.log('seed complete');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Default accounts come from the environment (see .env.example). Existing emails are left untouched.
async function seedUsers() {
  await syncUserTypes();
  const accounts = [
    ['SEED_ADMIN', 'Administrator', USER_TYPES.admin],
    ['SEED_USER', 'Demo User', USER_TYPES.users],
  ];
  for (const [prefix, name, user_type_id] of accounts) {
    const email = process.env[`${prefix}_EMAIL`];
    const password = process.env[`${prefix}_PASSWORD`];
    if (!email || !password) {
      console.log(`skipping ${prefix}: ${prefix}_EMAIL / ${prefix}_PASSWORD not set`);
      continue;
    }
    if (validatePassword(password)) throw new Error(`${prefix}_PASSWORD is too short`);
    if (process.env.NODE_ENV === 'production' && /^ChangeMe/i.test(password)) {
      throw new Error(
        `${prefix}_PASSWORD still has the example value — set a real one before seeding production`,
      );
    }
    if (await userModel.findByEmail(email)) {
      console.log(`user ${email} already exists`);
      continue;
    }
    await createUser({ name, email, password, user_type_id });
    console.log(
      `created ${email} (${Object.keys(USER_TYPES).find((k) => USER_TYPES[k] === user_type_id)})`,
    );
  }
}

seed()
  .then(seedUsers)
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
