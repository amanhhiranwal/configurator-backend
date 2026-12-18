import jwt from 'jsonwebtoken';
import { authConfig } from '../config/auth.config.js';

const nowSec = () => Math.floor(Date.now() / 1000);

// auth_time = when the user actually typed their password; it is carried over on every refresh.
export const signToken = (user, authTime = nowSec()) =>
  jwt.sign({ sub: String(user.id), auth_time: authTime }, process.env.JWT_SECRET, {
    expiresIn: authConfig.jwtExpiresIn,
    algorithm: 'HS256',
  });

// Returns { id, iat, exp, authTime }, or null if the token is missing/invalid/expired.
export function verifyToken(token) {
  try {
    const p = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const id = Number(p.sub);
    if (!Number.isInteger(id)) return null;
    return { id, iat: p.iat, exp: p.exp, authTime: p.auth_time ?? p.iat };
  } catch {
    return null;
  }
}

// Sliding session: once half of the token's life is used up, hand out a fresh one,
// unless the original login is older than the absolute cap.
export function refreshedTokenFor(user, claims, now = nowSec()) {
  const lifetime = claims.exp - claims.iat;
  if (claims.exp - now > lifetime / 2) return null;
  if (now - claims.authTime > authConfig.sessionMaxHours * 3600) return null;
  return signToken(user, claims.authTime);
}