import jwt from 'jsonwebtoken';
import { authConfig } from '../config/auth.config.js';

export const signToken = (user) =>
  jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, {
    expiresIn: authConfig.jwtExpiresIn,
    algorithm: 'HS256',
  });

// Returns the user id, or null if the token is missing/invalid/expired.
export function verifyToken(token) {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const id = Number(payload.sub);
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
}
