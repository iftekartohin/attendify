const AttendanceSession = require('../models/AttendanceSession');
const {
  api, auth, connectTestDb, disconnectTestDb, seedBasics,
} = require('./helpers/testDb');

let seed;
let courseId;
beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  courseId = String(seed.course._id);
});
afterAll(disconnectTestDb);

const startSession = (body = {}) => api.post('/api/sessions')
  .set(auth(seed.teacher.token))
  .send({ courseId, expiresInMinutes: 10, ...body });

describe('QR sessions + marking attendance', () => {
  test('teacher starts a session with QR image and token', async () => {
    const res = await startSession();
    expect(res.status).toBe(201);
    expect(res.body.qrCode).toMatch(/^data:image\/png/);
    expect(res.body.token).toBeTruthy();
    expect(res.body.session.status).toBe('active');
    // plain token is never stored in the DB (only its hash)
    const stored = await AttendanceSession.findById(res.body.session.id).select('+tokenHash');
    expect(stored.tokenHash).not.toBe(res.body.token);
    expect(stored.tokenHash).toHaveLength(64); // sha256 hex
  });

  test('session validation: courseId, minutes range, ownership, role', async () => {
    const t = auth(seed.teacher.token);
    expect((await api.post('/api/sessions').set(t).send({})).status).toBe(400);
    expect((await startSession({ expiresInMinutes: 0 })).status).toBe(400);
    expect((await startSession({ expiresInMinutes: 999 })).status).toBe(400);
    expect((await api.post('/api/sessions').set(auth(seed.otherTeacher.token))
      .send({ courseId })).status).toBe(404);
    expect((await api.post('/api/sessions').set(auth(seed.student.token))
      .send({ courseId })).status).toBe(403);
    expect((await startSession({ locationCheck: true })).status).toBe(400); // no coordinates
  });

  test('enrolled student marks present; duplicate 409; non-enrolled 403; bad token 400', async () => {
    const { body } = await startSession();
    const mark = (token, who) => api.post('/api/attendance/mark')
      .set(auth(who.token)).send({ token });

    expect((await mark('invalid-token', seed.student)).status).toBe(400);
    expect((await mark(body.token, seed.student2)).status).toBe(403); // not enrolled
    const ok = await mark(body.token, seed.student);
    expect(ok.status).toBe(201);
    expect(ok.body.attendance.status).toBe('present');
    expect((await mark(body.token, seed.student)).status).toBe(409);
    expect((await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({})).status).toBe(400);
    expect((await mark(body.token, seed.teacher)).status).toBe(403); // teacher role
  });

  test('rotating QR: previous token works in grace window, then dies', async () => {
    const { body } = await startSession();
    const rotated = await api.post(`/api/sessions/${body.session.id}/rotate`)
      .set(auth(seed.teacher.token));
    expect(rotated.status).toBe(200);
    expect(rotated.body.token).not.toBe(body.token);

    // previous token still inside the 5s grace window
    const grace = await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({ token: body.token });
    expect(grace.status).toBe(201);

    // rotate again: the first token is now fully invalid
    await api.post(`/api/sessions/${body.session.id}/rotate`).set(auth(seed.teacher.token));
    const dead = await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({ token: body.token });
    expect(dead.status).toBe(400);

    // other teacher cannot rotate / view live list
    expect((await api.post(`/api/sessions/${body.session.id}/rotate`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
  });

  test('live present list + stop session + rotate after stop fails', async () => {
    const { body } = await startSession();
    await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({ token: body.token });

    const live = await api.get(`/api/sessions/${body.session.id}/live`)
      .set(auth(seed.teacher.token));
    expect(live.status).toBe(200);
    expect(live.body.presentCount).toBe(1);
    expect(live.body.enrolledCount).toBe(1);
    expect(live.body.present[0].student).toMatchObject({
      studentId: 'C241073', name: 'Student One', email: 's1@test.com',
    });

    const stopped = await api.patch(`/api/sessions/${body.session.id}/stop`)
      .set(auth(seed.teacher.token));
    expect(stopped.status).toBe(200);
    expect(stopped.body.presentCount).toBe(1);

    expect((await api.post(`/api/sessions/${body.session.id}/rotate`)
      .set(auth(seed.teacher.token))).status).toBe(400);
    const lateMark = await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({ token: body.token });
    expect(lateMark.status).toBe(400);
  });

  test('expired session token is rejected and session auto-ended', async () => {
    const { body } = await startSession();
    await AttendanceSession.updateOne(
      { _id: body.session.id }, { expiresAt: new Date(Date.now() - 1000) }
    );
    const res = await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({ token: body.token });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/expired/i);
  });

  test('location check + one-device binding + teacher device reset', async () => {
    const { body } = await startSession({
      locationCheck: true, latitude: 23.8103, longitude: 90.4125, radiusMeters: 100,
    });
    const mark = (payload) => api.post('/api/attendance/mark')
      .set(auth(seed.student.token)).send({ token: body.token, ...payload });

    expect((await mark({ deviceId: 'phone-1' })).status).toBe(403); // no location
    expect((await mark({ deviceId: 'phone-1', latitude: 23.9, longitude: 90.5 })).status).toBe(403);
    expect((await mark({ deviceId: 'phone-1', latitude: 23.8104, longitude: 90.4126 })).status).toBe(201);

    const second = await startSession();
    const otherDevice = await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({ token: second.body.token, deviceId: 'someone-elses-phone' });
    expect(otherDevice.status).toBe(403);
    expect(otherDevice.body.message).toMatch(/another device/);

    const studentId = String(seed.student.user._id);
    expect((await api.post(`/api/attendance/reset-device/${studentId}`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
    expect((await api.post(`/api/attendance/reset-device/${studentId}`)
      .set(auth(seed.teacher.token))).status).toBe(200);
    const afterReset = await api.post('/api/attendance/mark').set(auth(seed.student.token))
      .send({ token: second.body.token, deviceId: 'someone-elses-phone' });
    expect(afterReset.status).toBe(201);
  });

  test('manual correction + my attendance + course attendance', async () => {
    const { body } = await startSession();
    const studentId = String(seed.student.user._id);
    const manual = (payload, who = seed.teacher) => api.post('/api/attendance/manual')
      .set(auth(who.token)).send(payload);

    expect((await manual({ sessionId: body.session.id, studentId, status: 'bogus' })).status).toBe(400);
    expect((await manual({
      sessionId: body.session.id, studentId: String(seed.student2.user._id), status: 'present',
    })).status).toBe(400); // not enrolled
    const late = await manual({ sessionId: body.session.id, studentId, status: 'late' });
    expect(late.status).toBe(200);
    expect(late.body.attendance.status).toBe('late');
    expect((await manual({ sessionId: body.session.id, studentId, status: 'absent' }, seed.otherTeacher)).status).toBe(404);

    const mine = await api.get('/api/attendance/my').set(auth(seed.student.token));
    expect(mine.status).toBe(200);
    expect(mine.body.attendance.length).toBeGreaterThan(0);
    expect(mine.body.pagination.total).toBe(mine.body.attendance.length);

    const filtered = await api.get(`/api/attendance/my?courseId=${courseId}`)
      .set(auth(seed.student.token));
    expect(filtered.body.attendance.every((a) => String(a.courseId._id) === courseId)).toBe(true);

    const byCourse = await api.get(`/api/attendance/course/${courseId}`)
      .set(auth(seed.teacher.token));
    expect(byCourse.status).toBe(200);
    expect((await api.get(`/api/attendance/course/${courseId}`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
  });

  test('sessions by course list', async () => {
    const res = await api.get(`/api/sessions/course/${courseId}`).set(auth(seed.teacher.token));
    expect(res.status).toBe(200);
    expect(res.body.sessions.length).toBeGreaterThan(0);
    expect(res.body.sessions[0]).toHaveProperty('presentCount');
    expect((await api.get(`/api/sessions/course/${courseId}`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
  });
});

describe('reports + exports', () => {
  test('teacher overview, course report, defaulters', async () => {
    const overview = await api.get('/api/reports/teacher/overview').set(auth(seed.teacher.token));
    expect(overview.status).toBe(200);
    expect(overview.body.totalCourses).toBe(1);
    expect(overview.body.totalEnrolled).toBe(1);
    expect((await api.get('/api/reports/teacher/overview').set(auth(seed.student.token))).status).toBe(403);

    const report = await api.get(`/api/reports/teacher/course/${courseId}`)
      .set(auth(seed.teacher.token));
    expect(report.status).toBe(200);
    expect(report.body.students).toHaveLength(1);
    expect(report.body.students[0].percentage).toBeGreaterThan(0);
    expect(report.body.students[0].student).toMatchObject({
      studentId: 'C241073', name: 'Student One', email: 's1@test.com',
    });
    const enrolled = await api.get(`/api/courses/${courseId}/students`)
      .set(auth(seed.teacher.token));
    expect(enrolled.status).toBe(200);
    expect(enrolled.body.students[0].student).toMatchObject({
      studentId: 'C241073', name: 'Student One', email: 's1@test.com',
    });
    expect((await api.get(`/api/reports/teacher/course/${courseId}`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);

    const defaulters = await api.get(`/api/reports/teacher/course/${courseId}/defaulters`)
      .set(auth(seed.teacher.token));
    expect(defaulters.status).toBe(200);
    expect(Array.isArray(defaulters.body.defaulters)).toBe(true);
  });

  test('student overview with percentage', async () => {
    const res = await api.get('/api/reports/student/overview').set(auth(seed.student.token));
    expect(res.status).toBe(200);
    expect(res.body.totalCourses).toBe(1);
    expect(res.body.percentage).toBeGreaterThan(0);
    expect((await api.get('/api/reports/student/overview').set(auth(seed.teacher.token))).status).toBe(403);
  });

  test('CSV and PDF exports download with correct content types', async () => {
    const csv = await api.get(`/api/reports/teacher/course/${courseId}/export.csv`)
      .set(auth(seed.teacher.token));
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text).toContain('"Student ID","Student Name","Email"');
    expect(csv.text).toContain('"C241073","Student One","s1@test.com"');

    const pdf = await api.get(`/api/reports/teacher/course/${courseId}/export.pdf`)
      .set(auth(seed.teacher.token))
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toMatch(/application\/pdf/);
    expect(pdf.body.toString('latin1').startsWith('%PDF')).toBe(true);
    const pdfText = pdf.body.toString('latin1');
    expect(pdfText).toContain('/MediaBox [0 0 842 595]'); // A4 landscape
    expect(pdfText).toContain('(Student ID)');
    expect(pdfText).toContain('(Email)');
    expect(pdfText).toContain('(C241073)');
    expect(pdfText).toContain('(s1@test.com)');

    expect((await api.get(`/api/reports/teacher/course/${courseId}/export.csv`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
    expect((await api.get(`/api/reports/teacher/course/${courseId}/export.pdf`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
    expect((await api.get(`/api/reports/teacher/course/${courseId}/defaulters`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
  });
});
