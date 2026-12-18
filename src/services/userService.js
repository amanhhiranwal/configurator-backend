import { USER_TYPES, authConfig } from '../config/auth.config.js';
import { HttpError } from '../middleware/error.js';
import { hashPassword } from './passwordService.js';
import * as userModel from '../models/userModel.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < authConfig.minPasswordLength) {
    return `Password must be at least ${authConfig.minPasswordLength} characters`;
  }
  return null;
}

// Validate user input. `partial` = update (only validate the fields that are present).
// Returns cleaned fields: { name, email, password, user_type_id, is_active }.
export function parseUserInput(body, { partial }) {
  const out = {};
  const errors = {};
  const has = (k) => body[k] !== undefined;

  if (!partial || has('name')) {
    if (!String(body.name || '').trim()) errors.name = 'Name is required';
    else out.name = String(body.name).trim();
  }
  if (!partial || has('email')) {
    if (!EMAIL_RE.test(String(body.email || '').trim())) errors.email = 'A valid email is required';
    else out.email = String(body.email).trim();
  }
  if (!partial || has('password')) {
    const msg = validatePassword(body.password);
    if (msg) errors.password = msg;
    else out.password = body.password;
  }
  if (has('user_type_id') || has('user_type')) {
    const id = has('user_type') ? USER_TYPES[body.user_type] : Number(body.user_type_id);
    if (!Object.values(USER_TYPES).includes(id))
      errors.user_type = `User type must be one of: ${Object.keys(USER_TYPES).join(', ')}`;
    else out.user_type_id = id;
  }
  if (has('is_active')) {
    const v = body.is_active;
    if (v === true || v === 'true') out.is_active = true;
    else if (v === false || v === 'false') out.is_active = false;
    else errors.is_active = 'is_active must be true or false';
  }

  if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);
  return out;
}

export async function createUser({ name, email, password, user_type_id }) {
  await assertEmailFree(email);
  return userModel.create({
    name,
    email,
    passwordHash: await hashPassword(password),
    userTypeId: user_type_id ?? USER_TYPES[authConfig.defaultUserType],
  });
}

export async function assertEmailFree(email, exceptId = null) {
  const existing = await userModel.findByEmail(email);
  if (existing && existing.id !== exceptId) {
    throw new HttpError(409, 'Validation failed', { email: 'This email is already in use' });
  }
}
