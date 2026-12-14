const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const AttendanceSession = require('../models/AttendanceSession');
const Attendance = require('../models/Attendance');
const { findOwnCourse, withPeriodInfo } = require('./courseController');
const { expectedPeriodsPerWeek } = require('../utils/period');

// Weighted period attendance: a session's periodCount is its weight
// (2-period day = 2). Percentage = credited periods / total period
// weights held x 100. "Late" counts as present (existing convention).
const percentage = (present, total) => (total === 0 ? 0 : Math.round((present / total) * 10000) / 100);
const WEIGHT_NOTE = 'One scan credits the full periods of that day (2-period day = 2 attendances). '
  + 'Percentage = credited periods / total periods held x 100. Late counts as present.';

// All sessions of a course, oldest first, with their weights.
const courseSessions = (courseId) => AttendanceSession.find({ courseId })
  .select('dateKey periodCount startTime status').sort({ startTime: 1 }).lean();
const totalPeriodsOf = (sessions) => sessions.reduce((sum, x) => sum + (x.periodCount || 1), 0);
const creditedOf = (records) => records
  .filter((r) => r.status === 'present' || r.status === 'late')
  .reduce((sum, r) => sum + (r.periodsCredited ?? 1), 0);

// Per-session breakdown for one student: date, periods (weight), status, credited.
const breakdownFor = (sessions, records) => {
  const bySession = new Map(records.map((r) => [String(r.sessionId), r]));
  return sessions.map((session) => {
    const record = bySession.get(String(session._id));
    const status = record ? record.status : 'absent';
    return {
      sessionId: session._id,
      date: session.dateKey || new Date(session.startTime).toISOString().slice(0, 10),
      periods: session.periodCount || 1,
      status,
      credited: status === 'absent' ? 0 : (record.periodsCredited ?? (session.periodCount || 1)),
    };
  });
};

// GET /api/reports/teacher/overview
const teacherOverview = async (req, res, next) => {
  try {
    const courses = await Course.find({ teacherId: req.user._id }).lean();
    const courseIds = courses.map((c) => c._id);
    const [totalEnrolled, totalSessions, activeSessions] = await Promise.all([
      Enrollment.countDocuments({ courseId: { $in: courseIds } }),
      AttendanceSession.countDocuments({ teacherId: req.user._id }),
      AttendanceSession.countDocuments({ teacherId: req.user._id, status: 'active', expiresAt: { $gt: new Date() } }),
    ]);
    const courseReports = await Promise.all(courses.map(async (c) => {
      const [enrolled, sessions] = await Promise.all([
        Enrollment.countDocuments({ courseId: c._id }),
        courseSessions(c._id),
      ]);
      return {
        courseId: c._id, courseName: c.courseName, courseCode: c.courseCode,
        creditHours: c.creditHours || 3,
        schedulePattern: c.schedulePattern || [],
        expectedPeriodsPerWeek: expectedPeriodsPerWeek(c),
        enrolled, sessions: sessions.length, totalPeriods: totalPeriodsOf(sessions),
      };
    }));
    return res.json({
      totalCourses: courses.length, totalEnrolled, totalSessions, activeSessions, courseReports,
    });
  } catch (error) { next(error); }
};

// Build the per-student weighted rows once; reused by JSON report,
// defaulter list, CSV and PDF.
const courseRows = async (course) => {
  const sessions = await courseSessions(course._id);
  const totalPeriods = totalPeriodsOf(sessions);
  const enrollments = await Enrollment.find({ courseId: course._id }).populate('studentId', 'name email studentId');
  const students = await Promise.all(enrollments.map(async (e) => {
    const records = await Attendance.find({ courseId: course._id, studentId: e.studentId._id })
      .select('sessionId status periodsCredited').lean();
    const present = records.filter((r) => r.status === 'present').length;
    const late = records.filter((r) => r.status === 'late').length;
    const credited = creditedOf(records);
    return {
      student: e.studentId,
      totalClasses: sessions.length, // sessions held (class days)
      totalPeriods, // sum of period weights held
      present, // sessions marked present
      late,
      presentPeriods: credited, // weighted credited periods
      absent: Math.max(sessions.length - present - late, 0),
      absentPeriods: Math.max(totalPeriods - credited, 0),
      percentage: percentage(credited, totalPeriods),
      periods: breakdownFor(sessions, records),
    };
  }));
  return { sessions, totalClasses: sessions.length, totalPeriods, students };
};

// GET /api/reports/teacher/course/:courseId — student-wise weighted report
const teacherCourseReport = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.courseId, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    const { sessions, totalClasses, totalPeriods, students } = await courseRows(course);
    return res.json({
      course: withPeriodInfo(course.toObject()),
      totalClasses,
      totalPeriods,
      expectedPeriodsPerWeek: expectedPeriodsPerWeek(course),
      note: WEIGHT_NOTE,
      // Session-level breakdown: each class day and its period weight.
      periodBreakdown: sessions.map((x) => ({
        sessionId: x._id,
        date: x.dateKey || new Date(x.startTime).toISOString().slice(0, 10),
        periods: x.periodCount || 1,
        status: x.status,
      })),
      students,
    });
  } catch (error) { next(error); }
};

// GET /api/reports/student/overview — personal + course-wise (weighted)
const studentOverview = async (req, res, next) => {
  try {
    const enrollments = await Enrollment.find({ studentId: req.user._id })
      .populate({ path: 'courseId', populate: { path: 'teacherId', select: 'name email' } });
    let totalPeriodsAll = 0;
    let presentPeriodsAll = 0;
    let totalClassesAll = 0;
    let presentClassesAll = 0;
    const courses = await Promise.all(enrollments.map(async (e) => {
      const course = e.courseId;
      const [sessions, records] = await Promise.all([
        courseSessions(course._id),
        Attendance.find({ courseId: course._id, studentId: req.user._id })
          .select('sessionId status periodsCredited').lean(),
      ]);
      const totalPeriods = totalPeriodsOf(sessions);
      const credited = creditedOf(records);
      const presentSessions = records.filter((r) => r.status !== 'absent').length;
      totalPeriodsAll += totalPeriods;
      presentPeriodsAll += credited;
      totalClassesAll += sessions.length;
      presentClassesAll += presentSessions;
      const pct = percentage(credited, totalPeriods);
      return {
        course: withPeriodInfo(course.toObject()),
        totalClasses: sessions.length,
        totalPeriods,
        present: presentSessions,
        presentPeriods: credited,
        absent: Math.max(sessions.length - presentSessions, 0),
        absentPeriods: Math.max(totalPeriods - credited, 0),
        expectedPeriodsPerWeek: expectedPeriodsPerWeek(course),
        percentage: pct,
        lowAttendance: totalPeriods > 0 && pct < 75,
        periods: breakdownFor(sessions, records),
      };
    }));
    const overallPercentage = percentage(presentPeriodsAll, totalPeriodsAll);
    return res.json({
      totalCourses: courses.length,
      totalClasses: totalClassesAll,
      presentClasses: presentClassesAll,
      absentClasses: Math.max(totalClassesAll - presentClassesAll, 0),
      totalPeriods: totalPeriodsAll,
      presentPeriods: presentPeriodsAll,
      absentPeriods: Math.max(totalPeriodsAll - presentPeriodsAll, 0),
      percentage: overallPercentage,
      lowAttendance: totalPeriodsAll > 0 && overallPercentage < 75,
      note: WEIGHT_NOTE,
      courses,
    });
  } catch (error) { next(error); }
};

// GET /api/reports/teacher/course/:courseId/defaulters (weighted % below 75%)
const defaulterList = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.courseId, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    const { totalClasses, totalPeriods, students } = await courseRows(course);
    const defaulters = students.filter((s) => totalPeriods > 0 && s.percentage < 75);
    return res.json({
      course: withPeriodInfo(course.toObject()), totalClasses, totalPeriods, defaulters,
    });
  } catch (error) { next(error); }
};

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

// GET /api/reports/teacher/course/:courseId/export.csv (opens in Excel)
const exportCsv = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.courseId, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    const { students, totalPeriods } = await courseRows(course);
    // One row per student per class day, with the period weight and the
    // credited periods, plus the student's weighted totals/percentage.
    const rows = students.flatMap((s) => (s.periods.length ? s.periods : [null]).map((per) => [
      s.student?.name, s.student?.studentId || '', s.student?.email,
      per ? per.date : '', per ? per.periods : '', per ? per.status : '',
      per ? per.credited : '', s.presentPeriods, totalPeriods, `${s.percentage}%`,
    ].map(csvCell).join(',')));
    const lines = [
      ['Student Name', 'Student ID', 'Email', 'Date', 'Periods', 'Status', 'Credited',
        'Present Periods', 'Total Periods', 'Percentage'].map(csvCell).join(','),
      ...rows,
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${course.courseCode}-attendance.csv"`);
    return res.send('﻿' + lines.join('\r\n'));
  } catch (error) { next(error); }
};

// Minimal hand-built PDF (no extra dependency): one text page per ~42 rows.
const buildPdf = (title, lines) => {
  const esc = (t) => String(t).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const pages = [];
  for (let i = 0; i < lines.length; i += 42) pages.push(lines.slice(i, i + 42));
  if (!pages.length) pages.push([]);
  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds = [];
  pages.forEach((pageLines, pi) => {
    const text = [
      'BT /F1 16 Tf 50 790 Td', `(${esc(title)}) Tj`, 'ET',
      'BT /F1 10 Tf 50 760 Td 14 TL',
      ...pageLines.map((l) => `(${esc(l)}) Tj T*`),
      'ET',
      `BT /F1 9 Tf 50 30 Td (Attendify - page ${pi + 1} of ${pages.length}) Tj ET`,
    ].join('\n');
    const contentId = add(`<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`);
    pageIds.push(add(`<< /Type /Page /Parent PAGES_ID /MediaBox [0 0 595 842] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`));
  });
  const pagesId = add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body.replace('PAGES_ID', `${pagesId} 0 R`)}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  return Buffer.from(pdf, 'binary');
};

// GET /api/reports/teacher/course/:courseId/export.pdf
const exportPdf = async (req, res, next) => {
  try {
    const course = await findOwnCourse(req.params.courseId, req.user._id);
    if (!course) return res.status(404).json({ message: 'Course not found or you do not have access to it.' });
    const { totalClasses, totalPeriods, students } = await courseRows(course);
    const lines = [
      `Course: ${course.courseCode} - ${course.courseName}    Class days: ${totalClasses}    Total periods: ${totalPeriods}    Date: ${new Date().toLocaleDateString()}`,
      'One scan credits the full periods of that day (2-period day = 2). Late counts as present.',
      '',
      'Name                      Date        Periods  Status   Credited  Present/Total  Percentage',
      '--------------------------------------------------------------------------------------',
      ...students.flatMap((s) => (s.periods.length ? s.periods : [null]).map((per) => [
        String(s.student?.name || '').padEnd(25).slice(0, 25),
        String(per ? per.date : '-').padEnd(11),
        String(per ? per.periods : '-').padEnd(8),
        String(per ? per.status : '-').padEnd(8),
        String(per ? per.credited : '-').padEnd(9),
        `${s.presentPeriods}/${totalPeriods}`.padEnd(14),
        `${s.percentage}%`,
      ].join(' '))),
    ];
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${course.courseCode}-attendance.pdf"`);
    return res.send(buildPdf(`Attendance Report - ${course.courseCode}`, lines));
  } catch (error) { next(error); }
};

module.exports = { teacherOverview, teacherCourseReport, studentOverview, defaulterList, exportCsv, exportPdf };
