const {
  api, auth, connectTestDb, disconnectTestDb, seedBasics, createUser,
} = require('./helpers/testDb');
const Course = require('../models/Course');

let seed;
let courseId;
let joinCode;
beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  const res = await api.post('/api/courses').set(auth(seed.teacher.token))
    .send({ courseName: 'Operating Systems', courseCode: 'CSE-3101' });
  courseId = res.body.course._id;
  joinCode = res.body.course.joinCode;
});
afterAll(disconnectTestDb);

describe('course join code', () => {
  test('new course gets a 6-char unambiguous uppercase join code', () => {
    expect(joinCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  });

  test('teacher sees join code on own courses; student list never contains it', async () => {
    const t = await api.get('/api/courses').set(auth(seed.teacher.token));
    expect(t.body.courses.find((c) => c._id === courseId).joinCode).toBe(joinCode);
    const s = await api.get('/api/courses').set(auth(seed.student2.token));
    const seen = s.body.courses.find((c) => c._id === courseId);
    expect(seen.joinCode).toBeUndefined();
    const detail = await api.get(`/api/courses/${courseId}`).set(auth(seed.student2.token));
    expect(detail.body.course.joinCode).toBeUndefined();
  });

  test('old course without code is backfilled on teacher read', async () => {
    const legacy = await Course.create({
      courseName: 'Legacy', courseCode: 'CSE-1000', teacherId: seed.teacher.user._id,
    });
    expect(legacy.joinCode).toBeUndefined();
    const res = await api.get('/api/courses').set(auth(seed.teacher.token));
    const found = res.body.courses.find((c) => String(c._id) === String(legacy._id));
    expect(found.joinCode).toMatch(/^[A-Z2-9]{6}$/);
  });

  test('student joins with valid code (case-insensitive), response has no teacher email', async () => {
    const res = await api.post('/api/enrollments/join').set(auth(seed.student2.token))
      .send({ code: joinCode.toLowerCase() });
    expect(res.status).toBe(201);
    expect(res.body.course.courseCode).toBe('CSE-3101');
    expect(res.body.course.teacherName).toBe('Test Teacher');
    expect(JSON.stringify(res.body)).not.toContain('teacher@test.com');
    expect(JSON.stringify(res.body)).not.toContain(joinCode);
  });

  test('duplicate join is 409, invalid code 404, empty code 400', async () => {
    expect((await api.post('/api/enrollments/join').set(auth(seed.student2.token))
      .send({ code: joinCode })).status).toBe(409);
    expect((await api.post('/api/enrollments/join').set(auth(seed.student.token))
      .send({ code: 'ZZZZZZ' })).status).toBe(404);
    expect((await api.post('/api/enrollments/join').set(auth(seed.student.token))
      .send({ code: '  ' })).status).toBe(400);
  });

  test('teacher/canteen cannot join with code (student only)', async () => {
    const canteen = await createUser({ name: 'Canteen', email: 'jc-canteen@test.com', role: 'canteen' });
    expect((await api.post('/api/enrollments/join').set(auth(seed.teacher.token))
      .send({ code: joinCode })).status).toBe(403);
    expect((await api.post('/api/enrollments/join').set(auth(canteen.token))
      .send({ code: joinCode })).status).toBe(403);
  });

  test('regenerate invalidates old code; non-owner teacher cannot regenerate', async () => {
    expect((await api.post(`/api/courses/${courseId}/join-code/regenerate`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
    expect((await api.post(`/api/courses/${courseId}/join-code/regenerate`)
      .set(auth(seed.student.token))).status).toBe(403);

    const res = await api.post(`/api/courses/${courseId}/join-code/regenerate`)
      .set(auth(seed.teacher.token));
    expect(res.status).toBe(200);
    expect(res.body.joinCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(res.body.joinCode).not.toBe(joinCode);

    const fresh = await createUser({ name: 'Fresh', email: 'fresh@test.com', role: 'student' });
    expect((await api.post('/api/enrollments/join').set(auth(fresh.token))
      .send({ code: joinCode })).status).toBe(404); // old code dead
    const joined = await api.post('/api/enrollments/join').set(auth(fresh.token))
      .send({ code: res.body.joinCode });
    expect(joined.status).toBe(201);
  });
});
