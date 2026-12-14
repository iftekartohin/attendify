// Idempotent demo seed: creates demo teacher/student/canteen manager, two courses,
// enrollment, canteen menu and library books if they do not exist yet.
// Used automatically on first deploy when SEED_DEMO=true (see server.js),
// or manually: node scripts/seedDemo.js
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { MenuItem, Book, CanteenSettings } = require('../models/Extras');
const { generateUniqueJoinCode, ensureJoinCode } = require('../utils/joinCode');

async function ensureUser(name, email, password, role, studentId = '') {
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      name,
      email,
      role,
      passwordHash: await bcrypt.hash(password, 10),
      studentId,
    });
    console.log(`Seeded ${role}: ${email}`);
  }
  return user;
}

async function seedDemo() {
  const teacher = await ensureUser('Demo Teacher', 'teacher@attendify.demo', 'Teacher123', 'teacher');
  const student = await ensureUser('Demo Student', 'student@attendify.demo', 'Student123', 'student', 'C221001');
  if (!student.studentId) { student.studentId = 'C221001'; await student.save(); }
  await ensureUser('Demo Canteen Manager', 'canteen@attendify.demo', 'Canteen123', 'canteen');

  // 3-credit courses: 2 periods one day + 1 period another day.
  for (const [courseName, courseCode, schedulePattern] of [
    ['Data Structures', 'CSE-2101', [
      { day: 'Sunday', periods: 2, startTime: '10:00' },
      { day: 'Tuesday', periods: 1, startTime: '10:00' },
    ]],
    ['Database Systems', 'CSE-2203', [
      { day: 'Monday', periods: 2, startTime: '11:30' },
      { day: 'Wednesday', periods: 1, startTime: '11:30' },
    ]],
  ]) {
    let course = await Course.findOne({ teacherId: teacher._id, courseCode });
    if (!course) {
      course = await Course.create({
        courseName, courseCode, teacherId: teacher._id, creditHours: 3, schedulePattern,
        joinCode: await generateUniqueJoinCode(Course),
      });
    } else if (!course.schedulePattern || course.schedulePattern.length === 0) {
      course.creditHours = 3;
      course.schedulePattern = schedulePattern;
      await course.save();
    }
    await ensureJoinCode(Course, course); // backfill join code on old demo courses
    await Enrollment.updateOne(
      { courseId: course._id, studentId: student._id },
      { $setOnInsert: { courseId: course._id, studentId: student._id } },
      { upsert: true }
    );
  }

  if ((await MenuItem.countDocuments()) === 0) {
    await MenuItem.insertMany([
      { name: 'Chicken Biryani', description: 'Special Friday biryani', price: 120, emoji: '🍛', category: 'Lunch' },
      { name: 'Beef Burger', description: 'Grilled beef patty burger', price: 100, emoji: '🍔', category: 'Snacks' },
      { name: 'Singara (2 pcs)', description: 'Crispy potato singara', price: 30, emoji: '🥟', category: 'Snacks' },
      { name: 'Cold Coffee', description: 'Iced coffee', price: 60, emoji: '🧋', category: 'Drinks' },
      { name: 'Egg Fried Rice', description: 'Egg fried rice with vegetables', price: 80, emoji: '🍚', category: 'Lunch' },
    ]);
    console.log('Seeded canteen menu');
  }

  // Demo payment numbers are placeholders only (labelled demo in the UI).
  // The canteen must replace them with its real bKash/Nagad numbers in
  // Canteen -> Payment Settings before accepting real payments.
  const settings = await CanteenSettings.findOne({ key: 'canteen' });
  if (!settings) {
    await CanteenSettings.create({
      key: 'canteen',
      bkashNumber: '01700000000',
      nagadNumber: '01800000000',
      accountName: 'Campus Canteen (Demo)',
      deliveryFee: 20,
    });
    console.log('Seeded demo canteen payment settings (placeholder numbers)');
  } else if (!settings.deliveryFee && settings.accountName === 'Campus Canteen (Demo)') {
    // Existing demo installs were seeded with free delivery; the default
    // delivery charge is now ৳20 (still editable in Payment Settings).
    settings.deliveryFee = 20;
    await settings.save();
  }

  if ((await Book.countDocuments()) === 0) {
    await Book.insertMany([
      { title: 'Introduction to Algorithms', author: 'Cormen et al.', category: 'CSE', copies: 5 },
      { title: 'Database System Concepts', author: 'Silberschatz', category: 'CSE', copies: 4 },
      { title: 'Computer Networking', author: 'Kurose & Ross', category: 'CSE', copies: 3 },
    ]);
    console.log('Seeded library books');
  }
}

module.exports = seedDemo;

if (require.main === module) {
  require('dotenv').config();
  const mongoose = require('mongoose');
  mongoose
    .connect(process.env.MONGO_URI)
    .then(seedDemo)
    .then(() => mongoose.disconnect())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
