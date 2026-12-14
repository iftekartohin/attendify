const {
  api, auth, connectTestDb, disconnectTestDb, seedBasics, createUser,
} = require('./helpers/testDb');
const googleAuth = require('../utils/googleAuth');

let seed;
beforeAll(async () => { await connectTestDb(); seed = await seedBasics(); });
afterAll(disconnectTestDb);

describe('auth: register', () => {
  test('registers a student and returns token + safe user', async () => {
    const res = await api.post('/api/auth/register')
      .send({ name: 'New Student', email: 'new@test.com', password: 'student123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('student');
    expect(res.body.user.passwordHash).toBeUndefined();
    const withId = await api.post('/api/auth/register')
      .send({ name: 'ID Student', email: 'idstudent@test.com', password: 'student123', studentId: ' C241099 ' });
    expect(withId.status).toBe(201);
    expect(withId.body.user.studentId).toBe('C241099');
  });

  test('direct role-choice registration: teacher and canteen are active immediately with own ID', async () => {
    const teacher = await api.post('/api/auth/register')
      .send({ name: 'Direct Teacher', email: 'direct.teacher@test.com', password: 'teacher123', role: 'teacher', teacherId: ' T-777 ' });
    expect(teacher.status).toBe(201);
    expect(teacher.body.user.role).toBe('teacher');
    expect(teacher.body.user.teacherId).toBe('T-777');
    expect(teacher.body.user.approvalStatus).toBe('approved');
    // Immediately usable as teacher (Manage Users is teacher-only).
    expect((await api.get('/api/users').set(auth(teacher.body.token))).status).toBe(200);
    const login = await api.post('/api/auth/login')
      .send({ email: 'direct.teacher@test.com', password: 'teacher123' });
    expect(login.body.user.role).toBe('teacher');

    const canteen = await api.post('/api/auth/register')
      .send({ name: 'Direct Canteen', email: 'direct.canteen@test.com', password: 'canteen123', role: 'canteen', managerId: 'CM-07' });
    expect(canteen.status).toBe(201);
    expect(canteen.body.user.role).toBe('canteen');
    expect(canteen.body.user.managerId).toBe('CM-07');
    const canteenLogin = await api.post('/api/auth/login')
      .send({ email: 'direct.canteen@test.com', password: 'canteen123' });
    expect(canteenLogin.body.user.role).toBe('canteen');
  });

  test('invalid registration role is rejected with 400', async () => {
    const res = await api.post('/api/auth/register')
      .send({ name: 'Admin Wannabe', email: 'admin@test.com', password: 'student123', role: 'admin' });
    expect(res.status).toBe(400);
  });

  test('duplicate email is rejected with 409', async () => {
    const res = await api.post('/api/auth/register')
      .send({ name: 'Copy', email: 's1@test.com', password: 'student123' });
    expect(res.status).toBe(409);
  });

  test('missing fields, bad email and short password are 400', async () => {
    expect((await api.post('/api/auth/register').send({ email: 'x@test.com' })).status).toBe(400);
    expect((await api.post('/api/auth/register')
      .send({ name: 'X', email: 'not-an-email', password: 'student123' })).status).toBe(400);
    expect((await api.post('/api/auth/register')
      .send({ name: 'X', email: 'x2@test.com', password: '123' })).status).toBe(400);
    expect((await api.post('/api/auth/register')
      .send({ name: 'x'.repeat(101), email: 'x3@test.com', password: 'student123' })).status).toBe(400);
  });
});

describe('auth: login / me / profile / id-card', () => {
  test('teacher and student can log in', async () => {
    const t = await api.post('/api/auth/login')
      .send({ email: 'teacher@test.com', password: 'password123' });
    expect(t.status).toBe(200);
    expect(t.body.user.role).toBe('teacher');
    const s = await api.post('/api/auth/login')
      .send({ email: 'S1@TEST.COM', password: 'password123' }); // case-insensitive email
    expect(s.status).toBe(200);
  });

  test('wrong password and unknown email are 401, missing fields 400', async () => {
    expect((await api.post('/api/auth/login')
      .send({ email: 'teacher@test.com', password: 'wrong' })).status).toBe(401);
    expect((await api.post('/api/auth/login')
      .send({ email: 'ghost@test.com', password: 'password123' })).status).toBe(401);
    expect((await api.post('/api/auth/login').send({})).status).toBe(400);
  });

  test('inactive account cannot log in (403)', async () => {
    await createUser({
      name: 'Inactive', email: 'inactive@test.com', role: 'student', status: 'inactive',
    });
    const res = await api.post('/api/auth/login')
      .send({ email: 'inactive@test.com', password: 'password123' });
    expect(res.status).toBe(403);
  });

  test('GET /me requires a valid token', async () => {
    expect((await api.get('/api/auth/me')).status).toBe(401);
    expect((await api.get('/api/auth/me').set(auth('not-a-token'))).status).toBe(401);
    const res = await api.get('/api/auth/me').set(auth(seed.student.token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('s1@test.com');
  });

  test('profile update works and validates the photo', async () => {
    const res = await api.put('/api/auth/profile').set(auth(seed.student.token))
      .send({ name: 'Student One Updated', studentId: 'C221001', semester: '5th', section: 'A' });
    expect(res.status).toBe(200);
    expect(res.body.user.studentId).toBe('C221001');

    const badPhoto = await api.put('/api/auth/profile').set(auth(seed.student.token))
      .send({ photo: 'https://example.com/not-a-data-url.png' });
    expect(badPhoto.status).toBe(400);

    const okPhoto = await api.put('/api/auth/profile').set(auth(seed.student.token))
      .send({ photo: 'data:image/png;base64,iVBORw0KGgo=' });
    expect(okPhoto.status).toBe(200);
  });

  test('digital ID card returns a QR code', async () => {
    const res = await api.get('/api/auth/id-card').set(auth(seed.student.token));
    expect(res.status).toBe(200);
    expect(res.body.qrCode).toMatch(/^data:image\/png/);
  });

  test('health check and unknown route', async () => {
    const health = await api.get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect((await api.get('/api/no-such-route').set(auth(seed.student.token))).status).toBe(404);
  });
});

describe('auth: Google sign-in', () => {
  const profiles = {
    'new-google-token': { googleId: 'g-1', email: 'gmail.new@test.com', name: 'Gmail New' },
    'teacher-google-token': { googleId: 'g-2', email: 'teacher@test.com', name: 'Teacher One' },
  };
  beforeAll(() => {
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    googleAuth._setVerifierForTests(async (token) => {
      if (!profiles[token]) throw new Error('invalid_token');
      return profiles[token];
    });
  });
  afterAll(() => { googleAuth._setVerifierForTests(null); delete process.env.GOOGLE_CLIENT_ID; });

  test('new Gmail becomes a student account', async () => {
    const res = await api.post('/api/auth/google').send({ idToken: 'new-google-token' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('student');
    expect(res.body.user.email).toBe('gmail.new@test.com');
    expect(res.body.user.name).toBe('Gmail New');
  });

  test('existing teacher Gmail keeps teacher role', async () => {
    const res = await api.post('/api/auth/google').send({ idToken: 'teacher-google-token' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('teacher');
  });

  test('invalid token is 401, missing token 400', async () => {
    expect((await api.post('/api/auth/google').send({ idToken: 'bogus' })).status).toBe(401);
    expect((await api.post('/api/auth/google').send({})).status).toBe(400);
  });

  test('unconfigured Google sign-in is 503', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    const res = await api.post('/api/auth/google').send({ idToken: 'new-google-token' });
    expect(res.status).toBe(503);
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
  });
});
