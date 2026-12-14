/**
 * Secure teacher-account setup (teachers can NOT self-register).
 * Usage:
 *   cd backend
 *   node scripts/createTeacher.js "Teacher Name" teacher@example.com "StrongPassword"
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

const run = async () => {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password) {
    console.error('Usage: node scripts/createTeacher.js "Teacher Name" teacher@example.com "StrongPassword"');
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
  const teacher = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'teacher',
  });
  console.log(`Teacher created: ${teacher.name} <${teacher.email}>`);
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exit(1);
});
