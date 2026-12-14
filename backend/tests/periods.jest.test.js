// Weighted period attendance: one QR scan credits the session's
// periodCount (2-period day = 2 attendances from one scan).
const {
  api, auth, connectTestDb, disconnectTestDb, seedBasics, createUser,
} = require('./helpers/testDb');
const Enrollment = require('../models/Enrollment');

let seed;
let teacher;
let courseId;
beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  teacher = auth(seed.teacher.token);
  // 3-credit course pattern: Sunday 2 periods + Tuesday 1 period
  const created = await api.post('/api/courses').set(teacher).send({
    courseName: 'Operating Systems',
    courseCode: 'CSE-3201',
    creditHours: 3,
    schedulePattern: [
      { day: 'Sunday', periods: 2, startTime: '10:00' },
      { day: 'Tuesday', periods: 1, startTime: '10:00' },
    ],
  });
  expect(created.status).toBe(201);
  expect(created.body.course.creditHours).toBe(3);
  expect(created.body.course.expectedPeriodsPerWeek).toBe(3);
  courseId = created.body.course._id;
  await Enrollment.create({ studentId: seed.student.user._id, courseId });
  await Enrollment.create({ studentId: seed.student2.user._id, courseId });
});
afterAll(disconnectTestDb);

const start = (body) => api.post('/api/sessions').set(teacher)
  .send({ courseId, expiresInMinutes: 10, ...body });
const mark = (token, who) => api.post('/api/attendance/mark')
  .set(auth(who.token)).send({ token });

describe('course credit + weekly pattern', () => {
  test('defaults: creditHours 3, empty pattern, expected 3/week', async () => {
    const res = await api.post('/api/courses').set(teacher)
      .send({ courseName: 'Plain Course', courseCode: 'CSE-1001' });
    expect(res.body.course.creditHours).toBe(3);
    expect(res.body.course.schedulePattern).toEqual([]);
    expect(res.body.course.expectedPeriodsPerWeek).toBe(3);
  });

  test('pattern validation: bad day, periods > 3, duplicate day, bad credit', async () => {
    const bad = (body) => api.post('/api/courses').set(teacher)
      .send({ courseName: 'X', courseCode: 'CSE-1002', ...body });
    expect((await bad({ schedulePattern: [{ day: 'Funday', periods: 2 }] })).status).toBe(400);
    expect((await bad({ schedulePattern: [{ day: 'Sunday', periods: 4 }] })).status).toBe(400);
    expect((await bad({
      schedulePattern: [{ day: 'Sunday', periods: 2 }, { day: 'Sunday', periods: 1 }],
    })).status).toBe(400);
    expect((await bad({ creditHours: 99 })).status).toBe(400);
  });

  test('teacher can update credit + pattern (3 periods in one day)', async () => {
    const res = await api.put(`/api/courses/${courseId}`).set(teacher).send({
      schedulePattern: [{ day: 'Sunday', periods: 3, startTime: '09:00' }],
    });
    expect(res.status).toBe(200);
    expect(res.body.course.expectedPeriodsPerWeek).toBe(3);
    // restore the 2+1 pattern for the weighted-week tests
    await api.put(`/api/courses/${courseId}`).set(teacher).send({
      schedulePattern: [
        { day: 'Sunday', periods: 2, startTime: '10:00' },
        { day: 'Tuesday', periods: 1, startTime: '10:00' },
      ],
    });
  });
});

describe('weighted sessions: one scan = periodCount attendances', () => {
  test('periodCount validation and pattern auto-suggest', async () => {
    expect((await start({ periodCount: 0 })).status).toBe(400);
    expect((await start({ periodCount: 4 })).status).toBe(400);
    expect((await start({ periodCount: 2, date: '13-12-2026' })).status).toBe(400);
    // 2026-12-13 is a Sunday -> pattern suggests 2 periods
    const sunday = await start({ date: '2026-12-13' });
    expect(sunday.status).toBe(201);
    expect(sunday.body.session.periodCount).toBe(2);
    expect(sunday.body.scheduledPeriodsToday).toBe(2);
    await api.patch(`/api/sessions/${sunday.body.session.id}/stop`).set(teacher);
  });

  test('mixed week: present only 2-period day = 66.67%, only 1-period day = 33.33%', async () => {
    // Sunday: 2 periods. Student One scans once -> credited 2.
    const sun = await start({ periodCount: 2, date: '2026-12-20' });
    expect(sun.body.session.periodCount).toBe(2);
    const scan = await mark(sun.body.token, seed.student);
    expect(scan.status).toBe(201);
    expect(scan.body.attendance.periodsCredited).toBe(2);
    // duplicate scan in the same session is still blocked
    expect((await mark(sun.body.token, seed.student)).status).toBe(409);
    await api.patch(`/api/sessions/${sun.body.session.id}/stop`).set(teacher);

    // Tuesday: 1 period. Only Student Two scans -> credited 1.
    const tue = await start({ periodCount: 1, date: '2026-12-22' });
    const scan2 = await mark(tue.body.token, seed.student2);
    expect(scan2.body.attendance.periodsCredited).toBe(1);
    await api.patch(`/api/sessions/${tue.body.session.id}/stop`).set(teacher);

    // Total held so far in this course: 2 (auto-suggest test) + 2 + 1 = 5
    // periods. Use a fresh course for the clean 2+1=3 week check below.
    const report = await api.get(`/api/reports/teacher/course/${courseId}`).set(teacher);
    expect(report.body.totalPeriods).toBe(5);
    expect(report.body.periodBreakdown.map((p) => p.periods)).toEqual([2, 2, 1]);
    const one = report.body.students.find((s) => s.student.email === 's1@test.com');
    expect(one.presentPeriods).toBe(2);
    expect(one.periods.find((p) => p.date === '2026-12-20'))
      .toMatchObject({ periods: 2, status: 'present', credited: 2 });
    expect(one.periods.find((p) => p.date === '2026-12-22'))
      .toMatchObject({ periods: 1, status: 'absent', credited: 0 });
  });

  test('clean 2+1 week percentages and defaulter on weighted %', async () => {
    const created = await api.post('/api/courses').set(teacher).send({
      courseName: 'Compiler Design', courseCode: 'CSE-4201', creditHours: 3,
      schedulePattern: [
        { day: 'Sunday', periods: 2 }, { day: 'Tuesday', periods: 1 },
      ],
    });
    const cid = created.body.course._id;
    await Enrollment.create({ studentId: seed.student.user._id, courseId: cid });
    await Enrollment.create({ studentId: seed.student2.user._id, courseId: cid });

    const sun = await api.post('/api/sessions').set(teacher)
      .send({ courseId: cid, periodCount: 2, date: '2026-12-20', expiresInMinutes: 10 });
    await mark(sun.body.token, seed.student); // present 2-period day only
    const tue = await api.post('/api/sessions').set(teacher)
      .send({ courseId: cid, periodCount: 1, date: '2026-12-22', expiresInMinutes: 10 });
    await mark(tue.body.token, seed.student2); // present 1-period day only

    const report = await api.get(`/api/reports/teacher/course/${cid}`).set(teacher);
    expect(report.body.totalPeriods).toBe(3);
    const one = report.body.students.find((s) => s.student.email === 's1@test.com');
    const two = report.body.students.find((s) => s.student.email === 's2@test.com');
    expect(one.presentPeriods).toBe(2);
    expect(one.percentage).toBe(66.67);
    expect(two.presentPeriods).toBe(1);
    expect(two.percentage).toBe(33.33);

    const overview = await api.get('/api/reports/student/overview')
      .set(auth(seed.student.token));
    const mine = overview.body.courses.find((c) => String(c.course._id) === String(cid));
    expect(mine.totalPeriods).toBe(3);
    expect(mine.presentPeriods).toBe(2);
    expect(mine.percentage).toBe(66.67);
    expect(mine.periods).toHaveLength(2);

    const defaulters = await api.get(`/api/reports/teacher/course/${cid}/defaulters`).set(teacher);
    expect(defaulters.body.defaulters.map((d) => d.student.email).sort())
      .toEqual(['s1@test.com', 's2@test.com']); // both below 75% weighted

    // CSV/PDF carry Date / Periods / Status / Credited
    const csv = await api.get(`/api/reports/teacher/course/${cid}/export.csv`).set(teacher);
    expect(csv.text).toContain('"Date","Periods","Status","Credited"');
    expect(csv.text).toContain('"2026-12-20","2","present","2"');
    expect(csv.text).toContain('"2026-12-22","1","absent","0"');
  });

  test('3-period day: one scan credits 3; manual correction credits full weight or 0', async () => {
    const created = await api.post('/api/courses').set(teacher).send({
      courseName: 'Machine Learning', courseCode: 'CSE-4301', creditHours: 3,
      schedulePattern: [{ day: 'Sunday', periods: 3 }],
    });
    const cid = created.body.course._id;
    await Enrollment.create({ studentId: seed.student.user._id, courseId: cid });
    await Enrollment.create({ studentId: seed.student2.user._id, courseId: cid });

    const day = await api.post('/api/sessions').set(teacher)
      .send({ courseId: cid, periodCount: 3, date: '2026-12-20', expiresInMinutes: 10 });
    const scan = await mark(day.body.token, seed.student);
    expect(scan.body.attendance.periodsCredited).toBe(3);

    // Manual: late credits full weight (3), absent credits 0.
    const late = await api.post('/api/attendance/manual').set(teacher).send({
      sessionId: day.body.session.id, studentId: String(seed.student2.user._id), status: 'late',
    });
    expect(late.body.attendance.periodsCredited).toBe(3);
    const absent = await api.post('/api/attendance/manual').set(teacher).send({
      sessionId: day.body.session.id, studentId: String(seed.student2.user._id), status: 'absent',
    });
    expect(absent.body.attendance.periodsCredited).toBe(0);

    const report = await api.get(`/api/reports/teacher/course/${cid}`).set(teacher);
    expect(report.body.totalPeriods).toBe(3);
    const one = report.body.students.find((s) => s.student.email === 's1@test.com');
    expect(one.percentage).toBe(100);
  });

  test('extra session same day allowed, each with its own weight', async () => {
    const a = await start({ periodCount: 2, date: '2026-12-27' });
    const b = await start({ periodCount: 1, date: '2026-12-27' }); // extra class
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    const sessions = await api.get(`/api/sessions/course/${courseId}`).set(teacher);
    const sameDay = sessions.body.sessions.filter((x) => x.dateKey === '2026-12-27');
    expect(sameDay.map((x) => x.periodCount).sort()).toEqual([1, 2]);
  });
});
