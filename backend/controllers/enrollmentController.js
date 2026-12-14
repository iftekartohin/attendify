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

// POST /api/enrollments/join (student) { code }
// Join a course with the teacher's 6-character join code. Response reveals
// only the course title/code and teacher NAME — never teacher email.
const joinWithCode = async (req, res, next) => {
  try {
    const code = String((req.body || {}).code || (req.body || {}).joinCode || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ message: 'Please enter the join code.' });
    const course = await Course.findOne({ joinCode: code }).populate('teacherId', 'name');
    if (!course) return res.status(404).json({ message: 'Invalid join code. Please check the code and try again.' });
    const existing = await Enrollment.findOne({ studentId: req.user._id, courseId: course._id });
    if (existing) return res.status(409).json({ message: 'You are already enrolled in this course.' });
    const enrollment = await Enrollment.create({ studentId: req.user._id, courseId: course._id });
    return res.status(201).json({
      message: 'Joined the course successfully.',
      enrollment,
      course: {
        _id: course._id,
        courseName: course.courseName,
        courseCode: course.courseCode,
        teacherName: course.teacherId?.name || '',
      },
    });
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
    const shaped = enrollments.map((e) => {
      const obj = e.toObject();
      if (obj.courseId && typeof obj.courseId === 'object') delete obj.courseId.joinCode;
      return obj;
    });
    return res.json({ enrollments: shaped, pagination: pg.meta(total, shaped.length) });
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

module.exports = { enroll, joinWithCode, myEnrollments, unenroll };
