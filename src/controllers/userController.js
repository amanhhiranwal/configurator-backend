import { USER_TYPES } from '../config/auth.config.js';
import { HttpError } from '../middleware/error.js';
import { hashPassword } from '../services/passwordService.js';
import { createUser, parseUserInput } from '../services/userService.js';
import * as userModel from '../models/userModel.js';
import { listUserTypes } from '../models/userTypeModel.js';
import { userListView, userView } from '../views/userView.js';

const parseId = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Invalid id');
  return id;
};

const loadUser = async (req) => {
  const user = await userModel.findById(parseId(req));
  if (!user) throw new HttpError(404, 'User not found');
  return user;
};

// Never leave the system without an active admin.
async function assertNotLastAdmin(target) {
  if (
    target.user_type_id === USER_TYPES.admin &&
    target.is_active &&
    (await userModel.countActiveAdmins(USER_TYPES.admin)) <= 1
  ) {
    throw new HttpError(409, 'At least one active admin is required');
  }
}

export const list = async (_req, res) => res.json(userListView(await userModel.list()));

export const types = async (_req, res) => res.json(await listUserTypes());

export const get = async (req, res) => res.json(userView(await loadUser(req)));

export async function create(req, res) {
  const input = parseUserInput(req.body || {}, { partial: false });
  if (input.user_type_id === undefined && !req.body?.user_type && !req.body?.user_type_id) {
    // admins must choose explicitly when creating accounts through this endpoint
    throw new HttpError(400, 'Validation failed', { user_type: 'User type is required' });
  }
  res.status(201).json(userView(await createUser(input)));
}

export async function update(req, res) {
  const target = await loadUser(req);
  const input = parseUserInput(req.body || {}, { partial: true });
  const isSelf = target.id === req.user.id;

  const changesType =
    input.user_type_id !== undefined && input.user_type_id !== target.user_type_id;
  const deactivates = input.is_active === false && target.is_active;
  if (isSelf && (changesType || deactivates)) {
    throw new HttpError(400, 'You cannot change your own user type or deactivate your own account');
  }
  if (changesType || deactivates) await assertNotLastAdmin(target);

  const { password, ...fields } = input;
  if (password) fields.password_hash = await hashPassword(password);
  res.json(userView(await userModel.update(target.id, fields)));
}

export async function remove(req, res) {
  const target = await loadUser(req);
  if (target.id === req.user.id) throw new HttpError(400, 'You cannot delete your own account');
  await assertNotLastAdmin(target);
  await userModel.remove(target.id);
  res.status(204).end();
}
