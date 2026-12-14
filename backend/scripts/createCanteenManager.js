/**
 * Secure canteen-manager setup (canteen managers can NOT self-register).
 * The canteen role can only manage the canteen (menu, orders, payment
 * settings, sales) — no teacher/course/attendance access.
 * Usage:
 *   cd backend
 *   node scripts/createCanteenManager.js "Canteen Manager Name" canteen@example.com "StrongPassword"
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

const run = async () => {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password) {
    console.error('Usage: node scripts/createCanteenManager.js "Canteen Manager Name" canteen@example.com "StrongPassword"');
    process.exit(1);
  }
  if (password.length < 6) {
    console.error('Password must be at least 6 characters.');
    process.exit(1);
  }
  await connectDB();
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    console.error('An account with this email already exists.');
    await mongoose.disconnect();
    process.exit(1);
  }
  const manager = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'canteen',
  });
  console.log(`Canteen manager created: ${manager.name} <${manager.email}>`);
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exit(1);
});
