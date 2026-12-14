const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { parsePagination } = require('../utils/pagination');

// POST /api/enrollments/:courseId (student)
const enroll = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) return res.status(404).json({ message: 'Course not found.' });
    const existing = await Enrollment.findOne({ studentId: req.user._id, courseId: course._id });
    if (existing) return res.status(409).json({ message: 'You are already enrolled in this course.' });
    const enrollment = await Enrollment.create({ studentId: req.user._id, courseId: course._id });
    return res.status(201).json({ message: 'Enrolled successfully.', enrollment });
  } catch (error) { next(error); }
};

// GET /api/enrollments/my (student)
const myEnrollments = async (req, res, next) => {
  try {
    const pg = parsePagination(req);
    const total = await Enrollment.countDocuments({ studentId: req.user._id });
    const enrollments = await pg.apply(Enrollment.find({ studentId: req.user._id })
      .populate({ path: 'courseId', populate: { path: 'teacherId', select: 'name email' } })
      .sort({ enrolledAt: -1 }));
    return res.json({ enrollments, pagination: pg.meta(total, enrollments.length) });
  } catch (error) { next(error); }
};

// DELETE /api/enrollments/:courseId (student, own enrollment only)
const unenroll = async (req, res, next) => {
  try {
    const deleted = await Enrollment.findOneAndDelete({ studentId: req.user._id, courseId: req.params.courseId });
    if (!deleted) return res.status(404).json({ message: 'Enrollment not found.' });
    return res.json({ message: 'Unenrolled successfully.' });
  } catch (error) { next(error); }
};

module.exports = { enroll, myEnrollments, unenroll };
