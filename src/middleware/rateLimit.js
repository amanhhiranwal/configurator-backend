import { HttpError } from './error.js';

export const rateLimit = ({ max, windowMs }) => {
  const hits = new Map();
  return (req, _res, next) => {
    const now = Date.now();
    const recent = (hits.get(req.ip) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return next(new HttpError(429, 'Too many requests, try again later'));
    recent.push(now);
    hits.set(req.ip, recent);
    return next();
  };
};