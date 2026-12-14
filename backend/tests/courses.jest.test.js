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

describe('courses CRUD + ownership', () => {
  test('teacher creates a course; student cannot (403)', async () => {
    const asStudent = await api.post('/api/courses').set(auth(seed.student.token))
      .send({ courseName: 'Algorithms', courseCode: 'CSE-2201' });
    expect(asStudent.status).toBe(403);

    const res = await api.post('/api/courses').set(auth(seed.teacher.token))
      .send({ courseName: 'Algorithms', courseCode: 'cse-2201' });
    expect(res.status).toBe(201);
    expect(res.body.course.courseCode).toBe('CSE-2201'); // upper-cased by schema
  });

  test('create validation: missing / non-string / too long', async () => {
    const t = auth(seed.teacher.token);
    expect((await api.post('/api/courses').set(t).send({ courseName: 'X' })).status).toBe(400);
    expect((await api.post('/api/courses').set(t)
      .send({ courseName: 42, courseCode: 'CSE-1' })).status).toBe(400);
    expect((await api.post('/api/courses').set(t)
      .send({ courseName: 'x'.repeat(121), courseCode: 'CSE-1' })).status).toBe(400);
  });

  test('duplicate course code for same teacher conflicts (409)', async () => {
    const res = await api.post('/api/courses').set(auth(seed.teacher.token))
      .send({ courseName: 'Data Structures Again', courseCode: 'CSE-2101' });
    expect(res.status).toBe(409);
  });

  test('teacher lists only own courses with counts; other teacher sees none', async () => {
    const mine = await api.get('/api/courses').set(auth(seed.teacher.token));
    expect(mine.status).toBe(200);
    expect(mine.body.courses).toHaveLength(2);
    const seeded = mine.body.courses.find((c) => c.courseCode === 'CSE-2101');
    expect(seeded.enrolledCount).toBe(1);
    expect(seeded.sessionCount).toBe(0);
    expect(mine.body.pagination.total).toBe(2);

    const other = await api.get('/api/courses').set(auth(seed.otherTeacher.token));
    expect(other.body.courses).toHaveLength(0);
  });

  test('student lists all courses with enrolled flag', async () => {
    const res = await api.get('/api/courses').set(auth(seed.student.token));
    expect(res.body.courses).toHaveLength(2);
    expect(res.body.courses.find((c) => c.courseCode === 'CSE-2101').enrolled).toBe(true);
    expect(res.body.courses.find((c) => c.courseCode === 'CSE-2201').enrolled).toBe(false);
  });

  test('get one course: owner/student ok, other teacher 404, bad id 400', async () => {
    expect((await api.get(`/api/courses/${courseId}`).set(auth(seed.teacher.token))).status).toBe(200);
    expect((await api.get(`/api/courses/${courseId}`).set(auth(seed.student.token))).status).toBe(200);
    expect((await api.get(`/api/courses/${courseId}`).set(auth(seed.otherTeacher.token))).status).toBe(404);
    expect((await api.get('/api/courses/not-an-id').set(auth(seed.teacher.token))).status).toBe(400);
  });

  test('update course: owner only, validates empty values', async () => {
    const t = auth(seed.teacher.token);
    const res = await api.put(`/api/courses/${courseId}`).set(t)
      .send({ courseName: 'Data Structures & Algorithms' });
    expect(res.status).toBe(200);
    expect(res.body.course.courseName).toBe('Data Structures & Algorithms');

    expect((await api.put(`/api/courses/${courseId}`).set(auth(seed.otherTeacher.token))
      .send({ courseName: 'Hijack' })).status).toBe(404);
    expect((await api.put(`/api/courses/${courseId}`).set(t).send({})).status).toBe(400);
    expect((await api.put(`/api/courses/${courseId}`).set(t)
      .send({ courseName: '   ' })).status).toBe(400);
    expect((await api.put(`/api/courses/${courseId}`).set(auth(seed.student.token))
      .send({ courseName: 'Hijack' })).status).toBe(403);
  });

  test('enrolled students list is owner-only', async () => {
    const res = await api.get(`/api/courses/${courseId}/students`).set(auth(seed.teacher.token));
    expect(res.status).toBe(200);
    expect(res.body.students).toHaveLength(1);
    expect(res.body.students[0].student.email).toBe('s1@test.com');
    expect((await api.get(`/api/courses/${courseId}/students`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
  });

  test('delete course removes it (owner only)', async () => {
    const created = await api.post('/api/courses').set(auth(seed.teacher.token))
      .send({ courseName: 'Temporary', courseCode: 'CSE-9999' });
    const id = created.body.course._id;
    expect((await api.delete(`/api/courses/${id}`).set(auth(seed.otherTeacher.token))).status).toBe(404);
    expect((await api.delete(`/api/courses/${id}`).set(auth(seed.teacher.token))).status).toBe(200);
    expect((await api.get(`/api/courses/${id}`).set(auth(seed.teacher.token))).status).toBe(404);
  });
});

describe('enrollments', () => {
  test('student enrolls, duplicate blocked, my enrollments, unenroll', async () => {
    const s2 = auth(seed.student2.token);
    expect((await api.post(`/api/enrollments/${courseId}`).set(s2)).status).toBe(201);
    expect((await api.post(`/api/enrollments/${courseId}`).set(s2)).status).toBe(409);

    const mine = await api.get('/api/enrollments/my').set(s2);
    expect(mine.body.enrollments).toHaveLength(1);
    expect(mine.body.enrollments[0].courseId.courseCode).toBe('CSE-2101');
    expect(mine.body.pagination.total).toBe(1);

    expect((await api.delete(`/api/enrollments/${courseId}`).set(s2)).status).toBe(200);
    expect((await api.delete(`/api/enrollments/${courseId}`).set(s2)).status).toBe(404);
  });

  test('enroll in missing course 404; teacher cannot enroll (403)', async () => {
    const missing = '64b64c2f4f1a2b3c4d5e6f70';
    expect((await api.post(`/api/enrollments/${missing}`).set(auth(seed.student.token))).status).toBe(404);
    expect((await api.post(`/api/enrollments/${courseId}`).set(auth(seed.teacher.token))).status).toBe(403);
    expect((await api.get('/api/enrollments/my').set(auth(seed.teacher.token))).status).toBe(403);
  });
});
