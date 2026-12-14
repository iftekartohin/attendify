// Consistent error shape everywhere: { message } with a clear,
// user-friendly sentence. The frontend shows `message` directly.
const notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error(err);
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate record. This already exists.' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID format.' });
  }
  return res.status(err.statusCode || 500).json({ message: err.statusCode ? (err.message || 'Request failed.') : 'Something went wrong on the server. Please try again.' });
};

module.exports = { notFound, errorHandler };
