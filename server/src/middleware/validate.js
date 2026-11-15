import { ApiError } from '../utils/helpers.js';

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(new ApiError(422, errors[0]?.message || 'Validation failed', errors));
  }
  req.body = result.data;
  next();
};

export const notFound = (req, res, next) => next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  let status = err.status || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors;

  if (err.name === 'ValidationError') {
    status = 422;
    errors = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    message = errors[0]?.message || 'Validation failed';
  }
  if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    message = `That ${field} is already in use`;
  }
  if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  }
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) });
};
