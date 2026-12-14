const { Notification } = require('../models/Extras');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');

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

// Notify every active user with one of the given roles (e.g. new canteen
// order -> canteen managers only). linkForRole may be a string or (role)=>link.
const notifyRoles = async (roles, type, title, body = '', linkForRole = () => '') => {
  try {
    const users = await User.find({ role: { $in: roles }, status: 'active' }).select('_id role').lean();
    if (users.length) {
      await Notification.insertMany(users.map((u) => ({
        userId: u._id, type, title, body, link: typeof linkForRole === 'function' ? linkForRole(u.role) : linkForRole,
      })));
    }
  } catch (e) { /* ignore */ }
};

module.exports = { notify, notifyCourseStudents, notifyRoles };
