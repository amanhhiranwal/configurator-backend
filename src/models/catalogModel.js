import { pool } from '../db/pool.js';

const rows = (sql) => pool.query(sql).then((r) => r.rows);

// Everything the wizard needs (active rows only), fetched in parallel.
export async function loadWizardData() {
  const [grades, modules, kitRatios, trainingModes, labItems, roles, boards, timelines, settings, finishes] =
    await Promise.all([
      rows('SELECT id, grade_number, name FROM grades WHERE is_active ORDER BY grade_number'),
      rows(`SELECT m.id, m.name, m.slug, m.description, m.image_url, m.recommended_students_per_kit, m.kit_unit_price,
                 COALESCE((SELECT array_agg(grade_id ORDER BY grade_id) FROM module_grades WHERE module_id = m.id), '{}') AS grade_ids
          FROM modules m WHERE m.is_active ORDER BY m.sort_order, m.name`),
      rows(
        'SELECT id, students_per_kit, label FROM kit_ratios WHERE is_active ORDER BY students_per_kit',
      ),
      rows(
        'SELECT id, name, code, description, price, price_unit FROM training_modes WHERE is_active ORDER BY sort_order',
      ),
      rows(
        'SELECT id, name, code, description, price FROM lab_config_items WHERE is_active ORDER BY sort_order',
      ),
      rows('SELECT id, name FROM roles WHERE is_active ORDER BY sort_order, name'),
      rows('SELECT id, name FROM boards WHERE is_active ORDER BY sort_order, name'),
      rows('SELECT id, name FROM timelines WHERE is_active ORDER BY sort_order, name'),
      rows('SELECT key, value FROM settings WHERE is_active'),
      rows('SELECT id, name FROM finishes WHERE is_active ORDER BY sort_order, name'),
    ]);
  return {
    grades,
    modules,
    kitRatios,
    trainingModes,
    labItems,
    roles,
    boards,
    timelines,
    settings,
    finishes,
  };
}

// Lookup tables used by the pricing service (includes inactive modules so old drafts still price).
export async function loadPricingCatalog() {
  const [modules, grades, training, labItems, settings] = await Promise.all([
    rows('SELECT id, name, kit_unit_price, recommended_students_per_kit FROM modules'),
    rows('SELECT id, grade_number, name FROM grades'),
    rows('SELECT code, name, price, price_unit FROM training_modes WHERE is_active'),
    rows('SELECT code, name, price FROM lab_config_items WHERE is_active'),
    rows('SELECT key, value FROM settings WHERE is_active'),
  ]);
  return {
    modules: new Map(modules.map((r) => [r.id, r])),
    grades: new Map(grades.map((r) => [r.id, r])),
    training: Object.fromEntries(training.map((r) => [r.code, r])),
    labItems: Object.fromEntries(labItems.map((r) => [r.code, r])),
    settings: Object.fromEntries(settings.map((r) => [r.key, r.value])),
  };
}
