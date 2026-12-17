export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Express 4 does not catch rejected promises: wrap async handlers so errors reach errorHandler.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function notFound(_req, _res, next) {
  next(new HttpError(404, 'Not found'));
}

 
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ error: 'Invalid JSON body' });
  // PostgreSQL constraint errors -> friendly 4xx
  if (err.code === '23505') {
    return res
      .status(409)
      .json({
        error: 'A record with the same unique value already exists',
        details: { constraint: err.constraint },
      });
  }
  if (err.code === '23503') {
    return res.status(409).json({ error: 'This record is in use and cannot be deleted' });
  }
  if (err.code === '23514' || err.code === '23502') {
    return res
      .status(400)
      .json({
        error: 'Invalid value',
        details: { constraint: err.constraint, column: err.column },
      });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
