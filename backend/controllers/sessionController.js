const QRCode = require('qrcode');
const AttendanceSession = require('../models/AttendanceSession');
const Attendance = require('../models/Attendance');
const Enrollment = require('../models/Enrollment');
const { findOwnCourse } = require('./courseController');
const { generateSessionToken, hashToken } = require('../utils/token');
const { notify, notifyCourseStudents } = require('../utils/notify');
const { parsePagination } = require('../utils/pagination');
const {
  todayKey, isValidDateKey, periodLabel, patternPeriodsForDay, dayNameForDateKey,
  MAX_PERIODS_PER_DAY,
} = require('../utils/period');

const ROTATE_SECONDS = 15; // QR token rotates every 15 seconds (anti-proxy)
const GRACE_SECONDS = 5; // previous token stays valid 5s so a scan in progress works

const sessionView = (s) => ({
  id: s._id, courseId: s.courseId, status: s.status,
  startTime: s.startTime, expiresAt: s.expiresAt,
  // Weighted periods: one scan on this session credits periodCount
  // attendances (e.g. 2 on a 2-period day).
  dateKey: s.dateKey || null,
  periodCount: s.periodCount || 1,
  periodLabel: periodLabel(s.periodCount || 1),
  locationCheck: s.locationCheck, radiusMeters: s.radiusMeters,
  rotateSeconds: ROTATE_SECONDS,
});

// POST /api/sessions (teacher) — start ONE QR session for today's class.
// body: { courseId, periodCount (1|2|3 "Periods today"; optional =
//         auto-suggest from the course weekly pattern for this weekday,
//         else 1), date ('YYYY-MM-DD', optional = today),
//         expiresInMinutes, locationCheck, latitude, longitude, radiusMeters }
// 3-credit pattern: 2 periods one day + 1 period another day (sometimes
// 3 in one day). One student scan = one record credited periodCount
// attendances. Extra sessions on the same day are allowed (extra class),
// each with its own weight; starting a new one ends the previous active.
const startSession = async (req, res, next) => {
  try {
    const {
      courseId, expiresInMinutes = 5, locationCheck, latitude, longitude, radiusMeters,
      periodCount, date,
    } = req.body || {};
    if (!courseId) return res.status(400).json({ message: 'courseId is required.' });
    const minutes = Number(expiresInMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 120) {
      return res.status(400).json({ message: 'expiresInMinutes must be between 1 and 120.' });
    }
    if (locationCheck && (latitude === undefined || longitude === undefined)) {
      return res.status(400).json({ message: 'Allow location access first, or turn off the location check.' });
    }
    const course = await findOwnCourse(courseId, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });

    // --- "Periods today" weight ---
    const dateKey = date === undefined ? todayKey() : String(date);
    if (!isValidDateKey(dateKey)) {
      return res.status(400).json({ message: 'date must be a valid date in YYYY-MM-DD format.' });
    }
    const scheduledToday = patternPeriodsForDay(course, dayNameForDateKey(dateKey));
    let weight;
    if (periodCount !== undefined) {
      weight = Number(periodCount);
      if (!Number.isInteger(weight) || weight < 1 || weight > MAX_PERIODS_PER_DAY) {
        return res.status(400).json({ message: 'periodCount (Periods today) must be 1, 2 or 3.' });
      }
    } else {
      // Auto-suggest from the weekly pattern (e.g. Sunday = 2 periods).
      weight = scheduledToday || 1;
    }

    // One-active rule: starting a new session ends any still-active
    // session of this course.
    await AttendanceSession.updateMany(
      { courseId: course._id, teacherId: req.user._id, status: 'active' },
      { status: 'ended', endTime: new Date() }
    );

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
    const session = await AttendanceSession.create({
      courseId: course._id,
      teacherId: req.user._id,
      dateKey,
      periodCount: weight,
      status: 'active',
      tokenHash: hashToken(token),
      tokenRotatedAt: new Date(),
      expiresAt,
      locationCheck: Boolean(locationCheck),
      latitude: locationCheck ? Number(latitude) : null,
      longitude: locationCheck ? Number(longitude) : null,
      radiusMeters: Math.max(20, Math.min(2000, Number(radiusMeters) || 100)),
    });

    const qrCode = await QRCode.toDataURL(token, { width: 320, margin: 2 });
    await notifyCourseStudents(course._id, 'session', 'Attendance session started',
      `${course.courseCode} (${periodLabel(weight)} today) - scan the QR code in class now.`, '/student/scan');
    return res.status(201).json({
      message: `Attendance session started (${periodLabel(weight)} today — one scan counts as ${weight} attendance${weight > 1 ? 's' : ''}).`,
      session: sessionView(session),
      scheduledPeriodsToday: scheduledToday,
      qrCode,
      token,
    });
  } catch (error) { next(error); }
};

// POST /api/sessions/:id/rotate (teacher) - rotating QR, called every 15s
const rotateSession = async (req, res, next) => {
  try {
    const session = await AttendanceSession.findOne({ _id: req.params.id, teacherId: req.user._id }).select('+tokenHash');
    if (!session) return res.status(404).json({ message: 'Session not found or you do not have access to it.' });
    if (session.status !== 'active' || new Date() > session.expiresAt) {
      return res.status(400).json({ message: 'This attendance session has ended.' });
    }
    const token = generateSessionToken();
    session.prevTokenHash = session.tokenHash;
    session.prevTokenValidUntil = new Date(Date.now() + GRACE_SECONDS * 1000);
    session.tokenHash = hashToken(token);
    session.tokenRotatedAt = new Date();
    await session.save();
    const qrCode = await QRCode.toDataURL(token, { width: 320, margin: 2 });
    return res.json({ session: sessionView(session), qrCode, token });
  } catch (error) { next(error); }
};

// GET /api/sessions/:id/live (teacher) - live present list, polled by the UI
const livePresentList = async (req, res, next) => {
  try {
    const session = await AttendanceSession.findOne({ _id: req.params.id, teacherId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Session not found or you do not have access to it.' });
    const records = await Attendance.find({ sessionId: session._id })
      .populate('studentId', 'name email studentId').sort({ date: 1 });
    const enrolledCount = await Enrollment.countDocuments({ courseId: session.courseId });
    return res.json({
      present: records.map((r) => ({
        student: r.studentId, status: r.status, date: r.date, source: r.source,
        periodsCredited: r.periodsCredited ?? (session.periodCount || 1),
      })),
      periodCount: session.periodCount || 1,
      presentCount: records.filter((r) => r.status !== 'absent').length,
      enrolledCount,
      sessionStatus: session.status,
    });
  } catch (error) { next(error); }
};

// After a session ends, warn students whose weighted period attendance
// fell below 75% (credited periods / total period weights held).
const warnDefaulters = async (courseId) => {
  try {
    const sessions = await AttendanceSession.find({ courseId }).select('periodCount').lean();
    const totalPeriods = sessions.reduce((sum, x) => sum + (x.periodCount || 1), 0);
    if (!totalPeriods) return;
    const enrollments = await Enrollment.find({ courseId }).lean();
    for (const e of enrollments) {
      const records = await Attendance.find({
        courseId, studentId: e.studentId, status: { $in: ['present', 'late'] },
      }).select('periodsCredited').lean();
      const credited = records.reduce((sum, r) => sum + (r.periodsCredited ?? 1), 0);
      const pct = Math.round((credited / totalPeriods) * 100);
      if (pct < 75) {
        await notify(e.studentId, 'low-attendance', 'Low attendance warning',
          `Your attendance in this course is ${pct}% (below 75%).`, '/student/history');
      }
    }
  } catch (err) { /* notification failure must not break stopping */ }
};

// PATCH /api/sessions/:id/stop (teacher, own only)
const stopSession = async (req, res, next) => {
  try {
    const session = await AttendanceSession.findOne({ _id: req.params.id, teacherId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Session not found or you do not have access to it.' });
    session.status = 'ended';
    session.endTime = new Date();
    await session.save();
    const presentCount = await Attendance.countDocuments({ sessionId: session._id, status: { $in: ['present', 'late'] } });
    await warnDefaulters(session.courseId);
    return res.json({ message: 'Attendance session stopped.', session: sessionView(session), presentCount });
  } catch (error) { next(error); }
};

// GET /api/sessions/course/:courseId (teacher, own course only)
const sessionsByCourse = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.courseId, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    const pg = parsePagination(req);
    const total = await AttendanceSession.countDocuments({ courseId: course._id });
    const sessions = await pg.apply(AttendanceSession.find({ courseId: course._id }).sort({ createdAt: -1 })).lean();
    const withCounts = await Promise.all(sessions.map(async (s) => ({
      ...s,
      presentCount: await Attendance.countDocuments({ sessionId: s._id, status: { $in: ['present', 'late'] } }),
    })));
    return res.json({ sessions: withCounts, pagination: pg.meta(total, withCounts.length) });
  } catch (error) { next(error); }
};

module.exports = { startSession, rotateSession, livePresentList, stopSession, sessionsByCourse, ROTATE_SECONDS };
