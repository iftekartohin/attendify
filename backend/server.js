require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(async () => {
    // On first deploy (SEED_DEMO=true) create demo accounts/courses/menu
    // so the site is usable immediately. Safe to leave on: it only
    // creates records that do not exist yet.
    if (process.env.SEED_DEMO === 'true') {
      try {
        await require('./scripts/seedDemo')();
      } catch (err) {
        console.error('Demo seed failed:', err.message);
      }
    }
    app.listen(PORT, () => console.log(`Attendify backend running on http://localhost:${PORT}`));
  })
  .catch((error) => {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  });
