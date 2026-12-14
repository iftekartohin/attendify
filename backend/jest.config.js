/** Jest configuration.
 *
 * Only *.jest.test.js files are Jest tests. tests/smoke.test.js is a
 * standalone end-to-end script (run it with `npm run test:smoke`) and is
 * deliberately NOT matched here, so it never runs twice.
 *
 * Tests run against a real local MongoDB test database
 * (mongodb://127.0.0.1:27099/attendify_test, override with
 * TEST_MONGO_URI). tests/globalSetup.js starts the bundled mongod if it
 * is not already running. Each suite drops the test DB before seeding,
 * and suites run in band (--runInBand in the npm script) so they never
 * fight over the shared test database.
 */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.jest.test.js'],
  globalSetup: '<rootDir>/tests/globalSetup.js',
  setupFiles: ['<rootDir>/tests/setupEnv.js'],
  testTimeout: 30000,
  collectCoverageFrom: [
    'controllers/**/*.js',
    'routes/**/*.js',
    'middleware/**/*.js',
    'utils/**/*.js',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'text-summary', 'json-summary', 'lcov'],
  coverageThreshold: {
    global: { lines: 70, statements: 70, functions: 70, branches: 55 },
  },
};
