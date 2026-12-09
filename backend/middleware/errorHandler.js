// Consistent JSON errors. Validation errors come back with per-field messages for the UI.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.name === 'ValidationError') {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return res.status(400).json({ error: 'Check the highlighted fields', fields });
  }
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid id' });
  if (err.code === 11000) return res.status(409).json({ error: 'That already exists' });
  if (err.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 4 MB' : 'Upload failed';
    return res.status(400).json({ error: msg, fields: { image: msg } });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed request' });

  const status = err.statusCode || err.status || 500;
  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message });
};

class APIError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { errorHandler, APIError, asyncHandler };
