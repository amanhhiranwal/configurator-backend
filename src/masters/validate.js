import { HttpError } from '../middleware/error.js';

// Validate + coerce a request body against a registry entry. Only whitelisted columns survive.
export function buildValues(master, body, { partial }) {
  const values = {};
  const errors = {};

  for (const f of master.fields) {
    let v = body[f.name];
    if (partial && v === undefined) continue;

    if (f.beforeSave) v = f.beforeSave(v, body);
    if (v === undefined && f.default !== undefined && !partial) v = f.default;

    const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
    if (empty) {
      if (f.required) errors[f.name] = `${f.label} is required`;
      else values[f.name] = null;
      continue;
    }

    switch (f.type) {
      case 'number': {
        const n = Number(v);
        if (!Number.isFinite(n)) errors[f.name] = `${f.label} must be a number`;
        else if (f.min !== undefined && n < f.min) errors[f.name] = `${f.label} must be ≥ ${f.min}`;
        else if (f.max !== undefined && n > f.max) errors[f.name] = `${f.label} must be ≤ ${f.max}`;
        else values[f.name] = n;
        break;
      }
      case 'boolean':
        values[f.name] = v === true || v === 'true' || v === 1 || v === '1';
        break;
      case 'select':
        if (!f.options.some((o) => o.value === v))
          errors[f.name] = `${f.label} has an invalid value`;
        else values[f.name] = v;
        break;
      default:
        values[f.name] = String(v).trim();
    }
  }

  if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);
  return values;
}
