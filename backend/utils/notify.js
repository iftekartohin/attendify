const { Notification } = require('../models/Extras');
const Enrollment = require('../models/Enrollment');

// Create one notification. Failures here should never break the main action.
const notify = async (userId, type, title, body = '', link = '') => {
  try { await Notification.create({ userId, type, title, body, link }); } catch (e) { /* ignore */ }
};

// Notify every student enrolled in a course.
const notifyCourseStudents = async (courseId, type, title, body = '', link = '') => {
  try {
    const enrollments = await Enrollment.find({ courseId }).select('studentId').lean();
    if (enrollments.length) {
      await Notification.insertMany(enrollments.map((e) => ({ userId: e.studentId, type, title, body, link })));
    }
  } catch (e) { /* ignore */ }
};

module.exports = { notify, notifyCourseStudents };
