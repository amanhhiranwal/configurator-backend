import { authConfig } from '../config/auth.config.js';
import { HttpError } from '../middleware/error.js';
import { clearLoginFailures, recordLoginFailure } from '../middleware/loginThrottle.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../services/passwordService.js';
import { signToken } from '../services/tokenService.js';
import { createUser, parseUserInput, validatePassword } from '../services/userService.js';
import * as userModel from '../models/userModel.js';
import { sessionView } from '../views/userView.js';
import * as resetModel from '../models/passwordResetModel.js';
import { hashToken, sendResetLink } from '../services/passwordResetService.js';

export async function login(req, res) {
  const email = String(req.body?.email || '').trim();
  const password = String(req.body?.password || '');
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const user = await userModel.findByEmail(email);
  // verify against a dummy hash when the user is unknown so response time doesn't reveal which emails exist
  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) {
    recordLoginFailure(req);
    throw new HttpError(401, 'Invalid email or password');
  }
  if (!user.is_active) throw new HttpError(403, 'This account has been disabled');

  clearLoginFailures(req);
  await userModel.touchLogin(user.id);
  res.json(sessionView(user, signToken(user)));
}

export const me = (req, res) => res.json(sessionView(req.user));

// Public sign-up: only when ALLOW_SELF_REGISTRATION=true, and always as the default (non-admin) user type.
export async function register(req, res) {
  if (!authConfig.allowSelfRegistration) throw new HttpError(403, 'Self-registration is disabled');
  const input = parseUserInput(
    { name: req.body?.name, email: req.body?.email, password: req.body?.password },
    { partial: false },
  );
  const user = await createUser(input);
  res.status(201).json(sessionView(user, signToken(user)));
}

export async function changePassword(req, res) {
  const { current_password: current, new_password: next } = req.body || {};
  if (!(await verifyPassword(String(current || ''), req.user.password_hash))) {
    throw new HttpError(400, 'Validation failed', {
      current_password: 'Current password is incorrect',
    });
  }
  const msg = validatePassword(next);
  if (msg) throw new HttpError(400, 'Validation failed', { new_password: msg });
  await userModel.update(req.user.id, { password_hash: await hashPassword(next) });
  res.status(204).end();
}

// Always answers the same way so the endpoint can't be used to discover which emails exist.
export async function forgotPassword(req, res) {
  const email = String(req.body?.email || '').trim();
  if (!email) throw new HttpError(400, 'Validation failed', { email: 'Email is required' });
  const user = await userModel.findByEmail(email);
  if (user?.is_active) {
    sendResetLink(user).catch((err) => console.error('Reset email failed:', err));
  }
  res.json({ message: 'If that email is registered, a reset link has been sent.' });
}

export async function resetPassword(req, res) {
  const token = String(req.body?.token || '');
  const next = req.body?.new_password;
  const msg = validatePassword(next);
  if (msg) throw new HttpError(400, 'Validation failed', { new_password: msg });
  const ok = token && (await resetModel.consumeAndSetPassword(hashToken(token), await hashPassword(next)));
  if (!ok) throw new HttpError(400, 'This reset link is invalid or has expired');
  res.status(204).end();
}