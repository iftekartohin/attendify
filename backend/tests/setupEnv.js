// Environment for the Jest suite. Runs before any test file (and before
// the Express app is required), so rate limiting is skipped in tests
// (see middleware/rateLimit.js) and JWT signing has a fixed secret.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'attendify-jest-test-secret';
process.env.JWT_EXPIRES_IN = '7d';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.TEST_MONGO_URI = process.env.TEST_MONGO_URI
  || 'mongodb://127.0.0.1:27099/attendify_test';
