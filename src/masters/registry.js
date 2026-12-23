// Single source of truth for every master: table, fields, validation and UI metadata.
// The frontend reads this (GET /api/masters) to render list + form screens generically.
//
// Field types: text | textarea | number | boolean | select | multiselect
//   select       -> `options` (static [{value,label}]) or `ref` (another master key)
//   multiselect  -> `ref` + `join` (link table) — saved through a link table
// Column order here is the order shown in the table and form.

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const active = { name: 'is_active', label: 'Active', type: 'boolean', default: true };

export const masters = {
  grades: {
    table: 'grades',
    label: 'Grades',
    singular: 'Grade',
    orderBy: 'grade_number',
    displayField: 'name',
    fields: [
      {
        name: 'grade_number',
        label: 'Grade number',
        type: 'number',
        required: true,
        min: 1,
        max: 12,
      },
      { name: 'name', label: 'Name', type: 'text', required: true },
      active,
    ],
  },

  modules: {
    table: 'modules',
    label: 'Modules',
    singular: 'Module',
    orderBy: 'sort_order, name',
    displayField: 'name',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      {
        name: 'slug',
        label: 'Slug',
        type: 'text',
        hint: 'Auto-generated from name if empty',
        beforeSave: (v, body) => v || slugify(body.name || ''),
      },
      { name: 'description', label: 'Description', type: 'textarea', hideInTable: true },
      { name: 'image_url', label: 'Image', type: 'image', hideInTable: true },
      {
        name: 'recommended_students_per_kit',
        label: 'Recommended students / kit',
        type: 'number',
        min: 1,
      },
      { name: 'kit_unit_price', label: 'Kit unit price (₹)', type: 'number', min: 0 },
      { name: 'sort_order', label: 'Sort order', type: 'number', default: 0 },
      active,
    ],
    // Curated grades (the enabled cells of the module × grade matrix)
    links: [
      {
        name: 'grade_ids',
        label: 'Grades offered',
        ref: 'grades',
        joinTable: 'module_grades',
        ownerColumn: 'module_id',
        targetColumn: 'grade_id',
      },
    ],
  },

  kit_ratios: {
    table: 'kit_ratios',
    label: 'Kit Ratios',
    singular: 'Kit ratio',
    orderBy: 'students_per_kit',
    displayField: 'label',
    fields: [
      {
        name: 'students_per_kit',
        label: 'Students per kit',
        type: 'number',
        required: true,
        min: 1,
      },
      {
        name: 'label',
        label: 'Label',
        type: 'text',
        hint: 'Auto-generated if empty',
        beforeSave: (v, body) =>
          v ||
          `1 kit per ${body.students_per_kit} student${Number(body.students_per_kit) > 1 ? 's' : ''}`,
      },
      active,
    ],
  },

  training_modes: {
    table: 'training_modes',
    label: 'Training Modes',
    singular: 'Training mode',
    orderBy: 'sort_order, name',
    displayField: 'name',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      {
        name: 'code',
        label: 'Code',
        type: 'text',
        required: true,
        beforeSave: (v, body) => v || slugify(body.name || '').replace(/-/g, '_'),
      },
      { name: 'description', label: 'Description', type: 'textarea', hideInTable: true },
      { name: 'price', label: 'Price (₹)', type: 'number', required: true, min: 0 },
      {
        name: 'price_unit',
        label: 'Price unit',
        type: 'select',
        required: true,
        options: [
          { value: 'session', label: 'per session' },
          { value: 'teacher', label: 'per teacher' },
        ],
      },
      { name: 'sort_order', label: 'Sort order', type: 'number', default: 0 },
      active,
    ],
  },

  lab_config_items: {
    table: 'lab_config_items',
    label: 'Lab Configuration',
    singular: 'Lab configuration item',
    orderBy: 'sort_order, name',
    displayField: 'name',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      {
        name: 'code',
        label: 'Code',
        type: 'text',
        required: true,
        beforeSave: (v, body) => v || slugify(body.name || '').replace(/-/g, '_'),
      },
      { name: 'description', label: 'Description', type: 'textarea', hideInTable: true },
      { name: 'price', label: 'Price (₹)', type: 'number', min: 0 },
      { name: 'sort_order', label: 'Sort order', type: 'number', default: 0 },
      active,
    ],
  },

  roles: {
    table: 'roles',
    label: 'Roles',
    singular: 'Role',
    orderBy: 'sort_order, name',
    displayField: 'name',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'sort_order', label: 'Sort order', type: 'number', default: 0 },
      active,
    ],
  },

  boards: {
    table: 'boards',
    label: 'Boards',
    singular: 'Board',
    orderBy: 'sort_order, name',
    displayField: 'name',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'sort_order', label: 'Sort order', type: 'number', default: 0 },
      active,
    ],
  },

  finishes: {
    table: 'finishes',
    label: 'Finishes',
    singular: 'Finish',
    orderBy: 'sort_order, name',
    displayField: 'name',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'sort_order', label: 'sort_order', type: 'number', default:0 },
      active,
    ],
  },

  timelines: {
    table: 'timelines',
    label: 'Timelines',
    singular: 'Timeline',
    orderBy: 'sort_order, name',
    displayField: 'name',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'sort_order', label: 'Sort order', type: 'number', default: 0 },
      active,
    ],
  },

  settings: {
    table: 'settings',
    label: 'Settings',
    singular: 'Setting',
    orderBy: 'key',
    displayField: 'key',
    fields: [
      { name: 'key', label: 'Key', type: 'text', required: true },
      { name: 'value', label: 'Value', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'text' },
      active,
    ],
  },
};
