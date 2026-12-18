import { authConfig } from '../config/auth.config.js';
import { HttpError } from './error.js';

// Tiny in-memory brute-force guard: N failed logins per IP+email per window. (Use Redis if you run several instances.)
const failures = new Map(); // key -> { count, resetAt }

const keyOf = (req) => `${req.ip}|${String(req.body?.email || '').toLowerCase()}`;

export function loginThrottle(req, _res, next) {
  const entry = failures.get(keyOf(req));
  if (entry && entry.resetAt > Date.now() && entry.count >= authConfig.loginMaxAttempts) {
    return next(new HttpError(429, 'Too many failed attempts. Try again later.'));
  }
  return next();
}

export function recordLoginFailure(req) {
  const key = keyOf(req);
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now)
    failures.set(key, { count: 1, resetAt: now + authConfig.loginWindowMs });
  else entry.count += 1;
}

export const clearLoginFailures = (req) => failures.delete(keyOf(req));
