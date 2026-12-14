const Attendance = require('../models/Attendance');
const AttendanceSession = require('../models/AttendanceSession');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const Course = require('../models/Course');
const { hashToken } = require('../utils/token');
const { findOwnCourse } = require('./courseController');
const { parsePagination } = require('../utils/pagination');

// Distance in metres between two GPS points (haversine formula).
const distanceMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

// POST /api/attendance/mark (student)
// body: { token, deviceId, latitude, longitude }
const markAttendance = async (req, res, next) => {
  try {
    const { token, deviceId, latitude, longitude } = req.body || {};
    if (!token || typeof token !== 'string') return res.status(400).json({ message: 'QR token is required.' });

    const hashed = hashToken(token.trim());
    // Accept the current rotating token, or the previous one inside its
    // short grace window (so a scan started just before rotation works).
    let session = await AttendanceSession.findOne({ tokenHash: hashed }).select('+tokenHash +prevTokenHash');
    if (!session) {
      const prev = await AttendanceSession.findOne({ prevTokenHash: hashed }).select('+tokenHash +prevTokenHash');
      if (prev && prev.prevTokenValidUntil && new Date() <= prev.prevTokenValidUntil) session = prev;
    }
    if (!session) return res.status(400).json({ message: 'Invalid or expired QR code. Scan the current code shown by your teacher.' });
    if (session.status !== 'active') return res.status(400).json({ message: 'This attendance session has ended.' });
    if (new Date() > session.expiresAt) {
      session.status = 'ended';
      session.endTime = new Date();
      await session.save();
      return res.status(400).json({ message: 'This QR code has expired.' });
    }

    const enrolled = await Enrollment.findOne({ studentId: req.user._id, courseId: session.courseId });
    if (!enrolled) return res.status(403).json({ message: 'You are not enrolled in this course.' });

    // Anti-proxy 1: one device per student account.
    if (deviceId) {
      if (!req.user.deviceId) {
        req.user.deviceId = String(deviceId);
        await req.user.save();
      } else if (req.user.deviceId !== String(deviceId)) {
        return res.status(403).json({
          message: 'This account is bound to another device. Use your own phone, or ask your teacher to reset your device.',
        });
      }
    }

    // Anti-proxy 2: classroom location check (only when teacher enabled it).
    if (session.locationCheck) {
      if (latitude === undefined || longitude === undefined || latitude === null || longitude === null) {
        return res.status(403).json({
          message: 'Location is required for this class. Please allow location access in your browser and try again.',
        });
      }
      const dist = distanceMeters(session.latitude, session.longitude, Number(latitude), Number(longitude));
      if (dist > session.radiusMeters) {
        return res.status(403).json({
          message: `You are about ${Math.round(dist)}m from the classroom (allowed ${session.radiusMeters}m). Attendance can only be marked inside the classroom.`,
        });
      }
    }

    const already = await Attendance.findOne({ sessionId: session._id, studentId: req.user._id });
    if (already && already.status !== 'absent') {
      return res.status(409).json({ message: 'Attendance already submitted for this session.' });
    }
    // Weighted credit: one scan counts as periodCount attendances
    // (2 on a 2-period day, 3 on a 3-period day).
    const weight = session.periodCount || 1;
    if (already) { // teacher had marked absent manually; student scan corrects it
      already.status = 'present';
      already.source = 'qr';
      already.periodsCredited = weight;
      already.date = new Date();
      await already.save();
      return res.status(201).json({
        message: `Attendance marked as Present (counts as ${weight} attendance${weight > 1 ? 's' : ''}).`,
        attendance: already,
      });
    }

    const attendance = await Attendance.create({
      sessionId: session._id,
      courseId: session.courseId,
      studentId: req.user._id,
      date: new Date(),
      status: 'present',
      source: 'qr',
      periodsCredited: weight,
    });
    return res.status(201).json({
      message: `Attendance marked as Present (counts as ${weight} attendance${weight > 1 ? 's' : ''}).`,
      attendance,
    });
  } catch (error) { next(error); }
};

// POST /api/attendance/manual (teacher) - manual correction
// body: { sessionId, studentId, status: present|late|absent }
const manualCorrection = async (req, res, next) => {
  try {
    const { sessionId, studentId, status } = req.body || {};
    if (!['present', 'late', 'absent'].includes(status)) {
      return res.status(400).json({ message: 'status must be present, late or absent.' });
    }
    const session = await AttendanceSession.findOne({ _id: sessionId, teacherId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Session not found or you do not have access to it.' });
    const enrolled = await Enrollment.findOne({ studentId, courseId: session.courseId });
    if (!enrolled) return res.status(400).json({ message: 'Student is not enrolled in this course.' });
    // Manual correction credits the session's full weight, or 0 if absent.
    const periodsCredited = status === 'absent' ? 0 : (session.periodCount || 1);
    const attendance = await Attendance.findOneAndUpdate(
      { sessionId: session._id, studentId },
      {
        courseId: session.courseId, status, source: 'manual', date: new Date(), periodsCredited,
      },
      { upsert: true, new: true }
    );
    return res.json({ message: `Attendance set to ${status}.`, attendance });
  } catch (error) { next(error); }
};

// POST /api/attendance/reset-device/:studentId (teacher, own-course students)
const resetDevice = async (req, res, next) => {
  try {
    const courses = await Course.find({ teacherId: req.user._id }).select('_id').lean();
    const linked = await Enrollment.findOne({
      studentId: req.params.studentId,
      courseId: { $in: courses.map((c) => c._id) },
    });
    if (!linked) return res.status(404).json({ message: 'Student not found in your courses.' });
    await User.updateOne({ _id: req.params.studentId }, { deviceId: null });
    return res.json({ message: 'Device binding reset. The student can mark attendance from a new device now.' });
  } catch (error) { next(error); }
};

// GET /api/attendance/my (student, own records only)
const myAttendance = async (req, res, next) => {
  try {
    const filter = { studentId: req.user._id };
    if (req.query.courseId) filter.courseId = req.query.courseId;
    const pg = parsePagination(req);
    const total = await Attendance.countDocuments(filter);
    const attendance = await pg.apply(Attendance.find(filter)
      .populate('courseId', 'courseName courseCode')
      .populate('sessionId', 'startTime endTime status dateKey periodCount')
      .sort({ date: -1 }));
    return res.json({ attendance, pagination: pg.meta(total, attendance.length) });
  } catch (error) { next(error); }
};

// GET /api/attendance/course/:courseId (teacher, own course only)
const attendanceByCourse = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.courseId, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    const pg = parsePagination(req);
    const total = await Attendance.countDocuments({ courseId: course._id });
    const attendance = await pg.apply(Attendance.find({ courseId: course._id })
      .populate('studentId', 'name email studentId')
      .populate('sessionId', 'startTime endTime status dateKey periodCount')
      .sort({ date: -1 }));
    return res.json({ attendance, pagination: pg.meta(total, attendance.length) });
  } catch (error) { next(error); }
};

module.exports = { markAttendance, manualCorrection, resetDevice, myAttendance, attendanceByCourse, distanceMeters };
