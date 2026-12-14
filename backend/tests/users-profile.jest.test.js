const {
  api, auth, connectTestDb, disconnectTestDb, seedBasics, createUser,
} = require('./helpers/testDb');

let seed;
let canteen;
beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  canteen = await createUser({ name: 'Canteen Boss', email: 'canteen@test.com', role: 'canteen' });
});
afterAll(disconnectTestDb);

describe('profile: own email / own password', () => {
  test('change email with correct current password; stays logged in, new email logs in', async () => {
    const mine = await createUser({ name: 'Own Mail', email: 'old@test.com', role: 'teacher' });
    const res = await api.put('/api/auth/email').set(auth(mine.token))
      .send({ newEmail: 'My.Own@Gmail.com', currentPassword: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('my.own@gmail.com');
    expect(res.body.user.role).toBe('teacher');
    // Old token still works (token carries user id).
    const me = await api.get('/api/auth/me').set(auth(mine.token));
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('my.own@gmail.com');
    // Login with the new email + same password.
    const login = await api.post('/api/auth/login')
      .send({ email: 'my.own@gmail.com', password: 'password123' });
    expect(login.status).toBe(200);
  });

  test('wrong current password is 401, duplicate email 409, bad email 400', async () => {
    const mine = await createUser({ name: 'Guard', email: 'guard@test.com', role: 'student' });
    expect((await api.put('/api/auth/email').set(auth(mine.token))
      .send({ newEmail: 'fresh@test.com', currentPassword: 'wrong' })).status).toBe(401);
    expect((await api.put('/api/auth/email').set(auth(mine.token))
      .send({ newEmail: 'teacher@test.com', currentPassword: 'password123' })).status).toBe(409);
    expect((await api.put('/api/auth/email').set(auth(mine.token))
      .send({ newEmail: 'not-an-email', currentPassword: 'password123' })).status).toBe(400);
    expect((await api.put('/api/auth/email').set(auth(mine.token))
      .send({ newEmail: 'guard@test.com', currentPassword: 'password123' })).status).toBe(400);
  });

  test('change password: wrong current 401, short new 400, then new password logs in', async () => {
    const mine = await createUser({ name: 'Pw User', email: 'pw@test.com', role: 'canteen' });
    expect((await api.put('/api/auth/password').set(auth(mine.token))
      .send({ currentPassword: 'wrong', newPassword: 'newpass123' })).status).toBe(401);
    expect((await api.put('/api/auth/password').set(auth(mine.token))
      .send({ currentPassword: 'password123', newPassword: '123' })).status).toBe(400);
    const res = await api.put('/api/auth/password').set(auth(mine.token))
      .send({ currentPassword: 'password123', newPassword: 'myownpass' });
    expect(res.status).toBe(200);
    expect((await api.post('/api/auth/login')
      .send({ email: 'pw@test.com', password: 'password123' })).status).toBe(401);
    const login = await api.post('/api/auth/login')
      .send({ email: 'pw@test.com', password: 'myownpass' });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('canteen');
  });
});

describe('manage users: teacher-only role promotion', () => {
  test('teacher lists and searches users with pagination', async () => {
    const res = await api.get('/api/users?page=1&limit=2').set(auth(seed.teacher.token));
    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(2);
    expect(res.body.pagination.total).toBeGreaterThanOrEqual(5);
    expect(res.body.users[0].passwordHash).toBeUndefined();
    const found = await api.get('/api/users?search=s1@test').set(auth(seed.teacher.token));
    expect(found.body.users).toHaveLength(1);
    expect(found.body.users[0].email).toBe('s1@test.com');
  });

  test('student and canteen are forbidden (403)', async () => {
    expect((await api.get('/api/users').set(auth(seed.student.token))).status).toBe(403);
    expect((await api.get('/api/users').set(auth(canteen.token))).status).toBe(403);
    expect((await api.patch(`/api/users/${seed.student2.user._id}/role`)
      .set(auth(seed.student.token)).send({ role: 'teacher' })).status).toBe(403);
    expect((await api.patch(`/api/users/${seed.student2.user._id}/role`)
      .set(auth(canteen.token)).send({ role: 'teacher' })).status).toBe(403);
  });

  test('registered user promoted student -> teacher -> canteen -> student, keeps own login', async () => {
    // Registered as student first; Manage Users promotion still works.
    const reg = await api.post('/api/auth/register')
      .send({ name: 'Real Teacher', email: 'real.teacher@gmail.com', password: 'ownpass123', role: 'student' });
    expect(reg.body.user.role).toBe('student');
    const id = reg.body.user._id;

    const promoted = await api.patch(`/api/users/${id}/role`)
      .set(auth(seed.teacher.token)).send({ role: 'teacher' });
    expect(promoted.status).toBe(200);
    expect(promoted.body.user.role).toBe('teacher');
    // Same own email/password now logs into teacher role; many teachers OK.
    const login = await api.post('/api/auth/login')
      .send({ email: 'real.teacher@gmail.com', password: 'ownpass123' });
    expect(login.body.user.role).toBe('teacher');

    const toCanteen = await api.patch(`/api/users/${id}/role`)
      .set(auth(seed.teacher.token)).send({ role: 'canteen' });
    expect(toCanteen.body.user.role).toBe('canteen');

    const demoted = await api.patch(`/api/users/${id}/role`)
      .set(auth(seed.teacher.token)).send({ role: 'student' });
    expect(demoted.body.user.role).toBe('student');
  });

  test('teacher cannot change own role; invalid role 400; unknown user 404', async () => {
    expect((await api.patch(`/api/users/${seed.teacher.user._id}/role`)
      .set(auth(seed.teacher.token)).send({ role: 'student' })).status).toBe(403);
    expect((await api.patch(`/api/users/${seed.student.user._id}/role`)
      .set(auth(seed.teacher.token)).send({ role: 'admin' })).status).toBe(400);
    expect((await api.patch('/api/users/507f1f77bcf86cd799439011/role')
      .set(auth(seed.teacher.token)).send({ role: 'teacher' })).status).toBe(404);
    expect((await api.patch('/api/users/not-an-id/role')
      .set(auth(seed.teacher.token)).send({ role: 'teacher' })).status).toBe(404);
  });
});
