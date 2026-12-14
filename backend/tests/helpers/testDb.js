// Shared helpers for the Jest suites: connect to the test database,
// wipe it, and seed a teacher + students + one course with enrollment.
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../../app');
const User = require('../../models/User');
const Course = require('../../models/Course');
const Enrollment = require('../../models/Enrollment');
const { generateJwt } = require('../../utils/token');

const api = request(app);
const auth = (token) => ({ Authorization: `Bearer ${token}` });

const connectTestDb = async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.TEST_MONGO_URI);
  }
  await mongoose.connection.dropDatabase();
};

const disconnectTestDb = async () => {
  await mongoose.disconnect();
};

const createUser = async ({ name, email, role, password = 'password123', status, studentId = '' }) => {
  const user = await User.create({
    name,
    email,
    role,
    status: status || 'active',
    studentId,
    passwordHash: await bcrypt.hash(password, 4), // low cost: tests only
  });
  return { user, token: generateJwt(user), password };
};

// Standard seed: teacher, otherTeacher, student (enrolled), student2
// (not enrolled), one course owned by teacher.
const seedBasics = async () => {
  const teacher = await createUser({ name: 'Test Teacher', email: 'teacher@test.com', role: 'teacher' });
  const otherTeacher = await createUser({ name: 'Other Teacher', email: 'other@test.com', role: 'teacher' });
  const student = await createUser({ name: 'Student One', email: 's1@test.com', role: 'student', studentId: 'C241073' });
  const student2 = await createUser({ name: 'Student Two', email: 's2@test.com', role: 'student' });
  const course = await Course.create({
    courseName: 'Data Structures', courseCode: 'CSE-2101', teacherId: teacher.user._id,
  });
  await Enrollment.create({ studentId: student.user._id, courseId: course._id });
  return { teacher, otherTeacher, student, student2, course };
};

module.exports = {
  app, api, auth, connectTestDb, disconnectTestDb, createUser, seedBasics,
};
