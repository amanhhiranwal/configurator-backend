import { permissionsFor } from '../config/auth.config.js';
import { refreshedTokenFor, verifyToken } from '../services/tokenService.js';
import * as userModel from '../models/userModel.js';
import { HttpError, asyncHandler } from './error.js';

// 401 unless a valid Bearer token for an existing, active user is supplied. Sets req.user.
// The user is re-read from the DB on every request so deactivation / role changes apply immediately.
export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const claims = token && verifyToken(token);
  if (!claims) throw new HttpError(401, 'Authentication required');

  const user = await userModel.findById(claims.id);
  if (!user || !user.is_active) throw new HttpError(401, 'Authentication required');

  req.user = user;
  req.permissions = permissionsFor(user.user_type);

  const fresh = refreshedTokenFor(user, claims);
  if (fresh) res.setHeader('X-Refreshed-Token', fresh);
  next();
});

export const can = (req, permission) => req.permissions?.includes(permission) ?? false;

// 403 unless the user holds ALL listed permissions. Use after `authenticate`.
export const authorize =
  (...required) =>
  (req, _res, next) => {
    const missing = required.filter((p) => !can(req, p));
    if (missing.length)
      return next(
        new HttpError(403, 'You do not have permission to do this', { required: missing }),
      );
    return next();
  };

// 403 unless the user holds AT LEAST ONE of the listed permissions.
export const authorizeAny =
  (...options) =>
  (req, _res, next) =>
    options.some((p) => can(req, p))
      ? next()
      : next(
          new HttpError(403, 'You do not have permission to do this', { required_any: options }),
        );
