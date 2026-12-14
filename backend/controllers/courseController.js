const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const AttendanceSession = require('../models/AttendanceSession');
const Attendance = require('../models/Attendance');
const { parsePagination } = require('../utils/pagination');
const { validateSchedulePattern, expectedPeriodsPerWeek } = require('../utils/period');
const { generateUniqueJoinCode, ensureJoinCode } = require('../utils/joinCode');

// creditHours: default 3 (3 periods/week). Returns { value } or { error }.
const parseCreditHours = (input) => {
  if (input === undefined) return { value: undefined };
  const n = Number(input);
  if (!Number.isFinite(n) || n < 1 || n > 6) {
    return { error: 'creditHours must be a number between 1 and 6.' };
  }
  return { value: n };
};

// Add computed period info to a plain course object for API responses.
const withPeriodInfo = (course) => ({
  ...course,
  creditHours: course.creditHours || 3,
  schedulePattern: course.schedulePattern || [],
  expectedPeriodsPerWeek: expectedPeriodsPerWeek(course),
});

// Students must never receive the join code in course lists/details —
// otherwise anyone could read it without the teacher sharing it.
const withoutJoinCode = (course) => {
  const { joinCode, ...rest } = course;
  return rest;
};

const findOwnCourse = (id, teacherId) => Course.findOne({ _id: id, teacherId });

// POST /api/courses (teacher)
const createCourse = async (req, res, next) => {
  try {
    const { courseName, courseCode, creditHours, schedulePattern } = req.body || {};
    if (typeof courseName !== 'string' || !courseName.trim()
      || typeof courseCode !== 'string' || !courseCode.trim()) {
      return res.status(400).json({ message: 'Course name and course code are required.' });
    }
    if (courseName.trim().length > 120 || courseCode.trim().length > 30) {
      return res.status(400).json({ message: 'Course name or code is too long.' });
    }
    const credit = parseCreditHours(creditHours);
    if (credit.error) return res.status(400).json({ message: credit.error });
    const schedule = validateSchedulePattern(schedulePattern);
    if (schedule.error) return res.status(400).json({ message: schedule.error });
    const normalizedCode = courseCode.trim().toUpperCase();
    const duplicate = await Course.exists({ teacherId: req.user._id, courseCode: normalizedCode });
    if (duplicate) {
      return res.status(409).json({ message: 'You already have a course with this course code.' });
    }
    const course = await Course.create({
      courseName: courseName.trim(),
      courseCode: normalizedCode,
      teacherId: req.user._id,
      creditHours: credit.value === undefined ? 3 : credit.value,
      schedulePattern: schedule.pattern || [],
      joinCode: await generateUniqueJoinCode(Course),
    });
    return res.status(201).json({ course: withPeriodInfo(course.toObject()) });
  } catch (error) { next(error); }
};

// GET /api/courses?page=1&limit=10 (pagination optional, see utils/pagination)
// Teacher: only own courses. Student: all courses + enrolled flag.
const getCourses = async (req, res, next) => {
  try {
    const pg = parsePagination(req);
    if (req.user.role === 'teacher') {
      const filter = { teacherId: req.user._id };
      const total = await Course.countDocuments(filter);
      const docs = await pg.apply(Course.find(filter).sort({ createdAt: -1 }));
      await Promise.all(docs.map((d) => ensureJoinCode(Course, d))); // backfill old courses
      const courses = docs.map((d) => d.toObject());
      const withCounts = await Promise.all(courses.map(async (c) => ({
        ...withPeriodInfo(c),
        enrolledCount: await Enrollment.countDocuments({ courseId: c._id }),
        sessionCount: await AttendanceSession.countDocuments({ courseId: c._id }),
      })));
      return res.json({ courses: withCounts, pagination: pg.meta(total, withCounts.length) });
    }
    const total = await Course.countDocuments();
    const courses = await pg.apply(Course.find().populate('teacherId', 'name email').sort({ createdAt: -1 })).lean();
    const enrollments = await Enrollment.find({ studentId: req.user._id }).select('courseId').lean();
    const enrolledIds = new Set(enrollments.map((e) => String(e.courseId)));
    const shaped = courses.map((c) => ({ ...withoutJoinCode(withPeriodInfo(c)), enrolled: enrolledIds.has(String(c._id)) }));
    return res.json({ courses: shaped, pagination: pg.meta(total, shaped.length) });
  } catch (error) { next(error); }
};

// GET /api/courses/:id
const getCourse = async (req, res, next) => {
  try {
    const course = req.user.role === 'teacher'
      ? await findOwnCourse(req.params.id, req.user._id)
      : await Course.findById(req.params.id).populate('teacherId', 'name email');
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    if (req.user.role === 'teacher') await ensureJoinCode(Course, course);
    const shaped = withPeriodInfo(course.toObject());
    return res.json({ course: req.user.role === 'teacher' ? shaped : withoutJoinCode(shaped) });
  } catch (error) { next(error); }
};

// POST /api/courses/:id/join-code/regenerate (teacher, own only)
// Old code stops working immediately.
const regenerateJoinCode = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.id, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    course.joinCode = await generateUniqueJoinCode(Course);
    await course.save();
    return res.json({ message: 'New join code generated. The old code no longer works.', joinCode: course.joinCode, course: withPeriodInfo(course.toObject()) });
  } catch (error) { next(error); }
};

// PUT /api/courses/:id (teacher, own only)
const updateCourse = async (req, res, next) => {
  try {
    const { courseName, courseCode, creditHours, schedulePattern } = req.body || {};
    if (!courseName && !courseCode && creditHours === undefined && schedulePattern === undefined) {
      return res.status(400).json({ message: 'Provide courseName, courseCode, creditHours or schedulePattern to update.' });
    }
    const course = await findOwnCourse(req.params.id, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    if (courseName !== undefined && (typeof courseName !== 'string' || !courseName.trim())) {
      return res.status(400).json({ message: 'Course name must not be empty.' });
    }
    if (courseCode !== undefined && (typeof courseCode !== 'string' || !courseCode.trim())) {
      return res.status(400).json({ message: 'Course code must not be empty.' });
    }
    const credit = parseCreditHours(creditHours);
    if (credit.error) return res.status(400).json({ message: credit.error });
    const schedule = validateSchedulePattern(schedulePattern);
    if (schedule.error) return res.status(400).json({ message: schedule.error });
    if (courseCode) {
      const normalizedCode = courseCode.trim().toUpperCase();
      const duplicate = await Course.exists({
        teacherId: req.user._id,
        courseCode: normalizedCode,
        _id: { $ne: course._id },
      });
      if (duplicate) {
        return res.status(409).json({ message: 'You already have a course with this course code.' });
      }
      course.courseCode = normalizedCode;
    }
    if (courseName) course.courseName = courseName.trim();
    if (credit.value !== undefined) course.creditHours = credit.value;
    if (schedule.pattern !== undefined) course.schedulePattern = schedule.pattern;
    await ensureJoinCode(Course, course);
    await course.save();
    return res.json({ course: withPeriodInfo(course.toObject()) });
  } catch (error) { next(error); }
};

// DELETE /api/courses/:id (teacher, own only) — also removes its enrollments/sessions/attendance
const deleteCourse = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.id, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    await Promise.all([
      Enrollment.deleteMany({ courseId: course._id }),
      AttendanceSession.deleteMany({ courseId: course._id }),
      Attendance.deleteMany({ courseId: course._id }),
    ]);
    await course.deleteOne();
    return res.json({ message: 'Course deleted successfully.' });
  } catch (error) { next(error); }
};

// GET /api/courses/:id/students (teacher, own only)
const getEnrolledStudents = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.id, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    const pg = parsePagination(req);
    const total = await Enrollment.countDocuments({ courseId: course._id });
    const enrollments = await pg.apply(Enrollment.find({ courseId: course._id })
      .populate('studentId', 'name email studentId role status').sort({ enrolledAt: 1 }));
    const students = enrollments.map((e) => ({ enrollmentId: e._id, enrolledAt: e.enrolledAt, student: e.studentId }));
    return res.json({ students, pagination: pg.meta(total, students.length) });
  } catch (error) { next(error); }
};

module.exports = { createCourse, getCourses, getCourse, updateCourse, deleteCourse, getEnrolledStudents, regenerateJoinCode, findOwnCourse, withPeriodInfo, withoutJoinCode };
