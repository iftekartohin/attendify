const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { sanitizeInput } = require('./middleware/sanitize');
const { generalLimiter } = require('./middleware/rateLimit');

const app = express();

// Behind a proxy (Render etc.) the real client IP arrives in
// X-Forwarded-For; rate limiting needs it. Enable with TRUST_PROXY=1
// (or automatically in production).
if (process.env.TRUST_PROXY || process.env.NODE_ENV === 'production') {
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
}

// Same-origin in production (backend serves the frontend), so reflect the
// request origin unless CLIENT_URL pins a specific frontend URL.
app.use(cors({ origin: process.env.CLIENT_URL || true, credentials: true }));
app.use(express.json({ limit: '2mb' })); // room for a small profile photo (data URL)
// Security: reject NoSQL-operator / dotted keys, then rate-limit the API.
app.use('/api', sanitizeInput);
app.use('/api', generalLimiter);

app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'Attendify API' }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/courses', require('./routes/courseRoutes'));
app.use('/api/enrollments', require('./routes/enrollmentRoutes'));
app.use('/api/sessions', require('./routes/sessionRoutes'));
app.use('/api/attendance', require('./routes/attendanceRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api', require('./routes/extrasRoutes')); // classroom, campus, canteen modules

// In production the backend can also serve the built frontend
// (frontend/dist), so the whole app runs from one URL/port.
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(path.join(frontendDist, 'index.html'))) {
  app.use(express.static(frontendDist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
      return res.sendFile(path.join(frontendDist, 'index.html'));
    }
    return next();
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
