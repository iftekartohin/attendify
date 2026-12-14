// Rate limiting (express-rate-limit).
//
// Two limiters:
//   - authLimiter:    strict, for login/register (brute-force protection)
//   - generalLimiter: generous, for the whole /api (abuse / scraping)
//
// Configuration via environment variables:
//   RATE_LIMIT_ENABLED=false   turn limiting off completely
//   RATE_LIMIT_WINDOW_MS       window length (default 15 minutes)
//   RATE_LIMIT_MAX             general limit per IP per window (default 1000;
//                              the UI polls live lists, so this stays roomy)
//   AUTH_RATE_LIMIT_MAX        auth limit per IP per window (default 50;
//                              a whole class may share one campus IP)
//
// Tests: when NODE_ENV=test the limiters are skipped so the Jest suite
// (hundreds of requests from 127.0.0.1) does not trip them; the limiter
// itself is unit-tested with its own small-limit instance. Set
// RATE_LIMIT_IN_TEST=true to force limiting on in tests. The standalone
// smoke test makes far fewer requests than either limit, so it passes
// with limiting fully enabled.

const { rateLimit } = require('express-rate-limit');

const intFromEnv = (name, fallback) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const limitingEnabled = () => {
  if (process.env.RATE_LIMIT_ENABLED === 'false') return false;
  if (process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_IN_TEST !== 'true') return false;
  return true;
};

const createLimiter = ({ windowMs, limit, message }) => rateLimit({
  windowMs,
  limit,
  standardHeaders: true, // RateLimit-* response headers
  legacyHeaders: false,
  skip: () => !limitingEnabled(),
  handler: (req, res) => res.status(429).json({ message }),
});

const windowMs = () => intFromEnv('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000);

const generalLimiter = createLimiter({
  windowMs: windowMs(),
  limit: intFromEnv('RATE_LIMIT_MAX', 1000),
  message: 'Too many requests. Please wait a few minutes and try again.',
});

const authLimiter = createLimiter({
  windowMs: windowMs(),
  limit: intFromEnv('AUTH_RATE_LIMIT_MAX', 50),
  message: 'Too many login/register attempts. Please wait a few minutes and try again.',
});

module.exports = { generalLimiter, authLimiter, createLimiter, limitingEnabled };
