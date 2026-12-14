const express = require('express');
const request = require('supertest');
const Course = require('../models/Course');
const { parsePagination, paginateArray } = require('../utils/pagination');
const { findForbiddenKey, sanitizeInput } = require('../middleware/sanitize');
const { createLimiter, limitingEnabled } = require('../middleware/rateLimit');
const { generateSessionToken, hashToken, generateJwt } = require('../utils/token');
const { distanceMeters } = require('../controllers/attendanceController');
const { notFound, errorHandler } = require('../middleware/errorHandler');
const {
  api, auth, connectTestDb, disconnectTestDb, seedBasics,
} = require('./helpers/testDb');

let seed;
beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  // 12 extra courses so pagination has something to page through
  for (let i = 1; i <= 12; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await Course.create({
      courseName: `Course ${i}`,
      courseCode: `CSE-${3000 + i}`,
      teacherId: seed.teacher.user._id,
    });
  }
});
afterAll(disconnectTestDb);

describe('pagination: API behaviour', () => {
  test('page/limit slice the list and report metadata', async () => {
    const page1 = await api.get('/api/courses?page=1&limit=5').set(auth(seed.teacher.token));
    expect(page1.status).toBe(200);
    expect(page1.body.courses).toHaveLength(5);
    expect(page1.body.pagination).toEqual({
      page: 1, limit: 5, total: 13, totalPages: 3, hasNextPage: true, hasPrevPage: false,
    });

    const page3 = await api.get('/api/courses?page=3&limit=5').set(auth(seed.teacher.token));
    expect(page3.body.courses).toHaveLength(3);
    expect(page3.body.pagination.hasNextPage).toBe(false);
    expect(page3.body.pagination.hasPrevPage).toBe(true);

    const beyond = await api.get('/api/courses?page=99&limit=5').set(auth(seed.teacher.token));
    expect(beyond.body.courses).toHaveLength(0);
    expect(beyond.body.pagination.total).toBe(13);
  });

  test('no page/limit = full list (backward compatible)', async () => {
    const res = await api.get('/api/courses').set(auth(seed.teacher.token));
    expect(res.body.courses).toHaveLength(13);
    expect(res.body.pagination.total).toBe(13);
    expect(res.body.pagination.totalPages).toBe(1);
  });

  test('only page given = default limit 10; limit is capped at 100', async () => {
    const res = await api.get('/api/courses?page=2').set(auth(seed.teacher.token));
    expect(res.body.courses).toHaveLength(3);
    expect(res.body.pagination.limit).toBe(10);

    const capped = await api.get('/api/courses?limit=500').set(auth(seed.teacher.token));
    expect(capped.body.pagination.limit).toBe(100);
    expect(capped.body.courses).toHaveLength(13);
  });

  test('invalid page/limit are rejected with 400', async () => {
    const t = auth(seed.teacher.token);
    expect((await api.get('/api/courses?page=0').set(t)).status).toBe(400);
    expect((await api.get('/api/courses?page=-1').set(t)).status).toBe(400);
    expect((await api.get('/api/courses?limit=abc').set(t)).status).toBe(400);
    expect((await api.get('/api/courses?limit=1.5').set(t)).status).toBe(400);
  });

  test('pagination works on notifications, books, menu, orders, attendance history', async () => {
    const notif = await api.get('/api/notifications?page=1&limit=2').set(auth(seed.student.token));
    expect(notif.status).toBe(200);
    expect(notif.body.pagination.limit).toBe(2);
    expect(notif.body).toHaveProperty('unread');

    const books = await api.get('/api/books?page=1&limit=9').set(auth(seed.student.token));
    expect(books.body.pagination.page).toBe(1);

    const menu = await api.get('/api/canteen/menu?page=1&limit=9').set(auth(seed.student.token));
    expect(menu.body.pagination).toHaveProperty('totalPages');

    const orders = await api.get('/api/canteen/orders?page=1&limit=5').set(auth(seed.student.token));
    expect(orders.body.pagination.limit).toBe(5);

    const history = await api.get('/api/attendance/my?page=1&limit=10').set(auth(seed.student.token));
    expect(history.body.pagination.limit).toBe(10);
  });
});

describe('pagination: unit', () => {
  test('parsePagination defaults and meta for empty lists', () => {
    const pg = parsePagination({ query: {} });
    expect(pg.requested).toBe(false);
    expect(pg.slice([1, 2, 3])).toEqual([1, 2, 3]);
    expect(pg.meta(0, 0)).toEqual({
      page: 1, limit: 0, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false,
    });
    const capped = parsePagination({ query: {} }, { defaultLimit: 100 });
    expect(capped.limit).toBe(100);
    expect(() => parsePagination({ query: { page: 'x' } })).toThrow(/positive integer/);
  });

  test('paginateArray slices and reports', () => {
    const { items, pagination } = paginateArray(
      { query: { page: '2', limit: '3' } }, [1, 2, 3, 4, 5, 6, 7]
    );
    expect(items).toEqual([4, 5, 6]);
    expect(pagination).toEqual({
      page: 2, limit: 3, total: 7, totalPages: 3, hasNextPage: true, hasPrevPage: true,
    });
  });
});

describe('injection protection', () => {
  test('NoSQL operator in login body is rejected (classic $gt bypass)', async () => {
    const res = await api.post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not allowed/);
  });

  test('operator keys nested in arrays / objects are rejected', async () => {
    const res = await api.post('/api/canteen/orders').set(auth(seed.student.token))
      .send({ items: [{ itemId: { $ne: null }, qty: 1 }] });
    expect(res.status).toBe(400);
  });

  test('dotted keys and prototype-pollution keys are rejected', async () => {
    const dotted = await api.post('/api/courses').set(auth(seed.teacher.token))
      .send({ courseName: 'X', courseCode: 'CSE-1', 'teacherId.role': 'admin' });
    expect(dotted.status).toBe(400);

    const proto = await api.post('/api/auth/register')
      .send('{"name":"X","email":"p@test.com","password":"student123","__proto__":{"admin":true}}')
      .set('Content-Type', 'application/json');
    expect(proto.status).toBe(400);
  });

  test('operator in query string is rejected', async () => {
    const res = await api.get('/api/books?q[$gt]=').set(auth(seed.student.token));
    expect(res.status).toBe(400);
    const res2 = await api.get('/api/attendance/my?courseId[$ne]=x').set(auth(seed.student.token));
    expect(res2.status).toBe(400);
  });

  test('legitimate payloads with $ or dots inside VALUES still work', async () => {
    const res = await api.post('/api/courses').set(auth(seed.teacher.token))
      .send({ courseName: 'Price $5.00 basics', courseCode: 'CSE-4001' });
    expect(res.status).toBe(201);
  });

  test('findForbiddenKey unit checks', () => {
    expect(findForbiddenKey({ a: { b: 1 } })).toBeNull();
    expect(findForbiddenKey({ a: [{ $where: 'x' }] })).toBe('$where');
    expect(findForbiddenKey({ 'a.b': 1 })).toBe('a.b');
    expect(findForbiddenKey(null)).toBeNull();
    expect(findForbiddenKey('string')).toBeNull();
  });

  test('sanitizeInput passes clean requests through', () => {
    const next = jest.fn();
    sanitizeInput({ body: { a: 1 }, query: {}, params: {} }, {}, next);
    expect(next).toHaveBeenCalled();
  });
});

describe('rate limiting', () => {
  test('limiter returns 429 after the configured number of requests', async () => {
    const app = express();
    app.use(createLimiter({ windowMs: 60000, limit: 3, message: 'Slow down.' }));
    app.get('/ping', (req, res) => res.json({ ok: true }));
    const agent = request(app);

    process.env.RATE_LIMIT_IN_TEST = 'true'; // force on despite NODE_ENV=test
    try {
      for (let i = 0; i < 3; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        expect((await agent.get('/ping')).status).toBe(200);
      }
      const blocked = await agent.get('/ping');
      expect(blocked.status).toBe(429);
      expect(blocked.body.message).toBe('Slow down.');
      expect(blocked.headers['ratelimit-limit'] || blocked.headers['ratelimit']).toBeTruthy();
    } finally {
      delete process.env.RATE_LIMIT_IN_TEST;
    }
  });

  test('limiting is skipped in tests and when disabled by env', () => {
    expect(process.env.NODE_ENV).toBe('test');
    expect(limitingEnabled()).toBe(false); // Jest suite must not trip limits
    process.env.RATE_LIMIT_IN_TEST = 'true';
    expect(limitingEnabled()).toBe(true);
    process.env.RATE_LIMIT_ENABLED = 'false';
    expect(limitingEnabled()).toBe(false);
    delete process.env.RATE_LIMIT_IN_TEST;
    delete process.env.RATE_LIMIT_ENABLED;
  });

  test('many API requests in the test env are not rate limited', async () => {
    for (let i = 0; i < 15; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const res = await api.post('/api/auth/login')
        .send({ email: 'teacher@test.com', password: 'wrong' });
      expect(res.status).toBe(401); // never 429 inside the suite
    }
  });
});

describe('utils + error handler units', () => {
  test('token helpers', () => {
    const token = generateSessionToken();
    expect(token).toHaveLength(64);
    expect(hashToken(token)).toHaveLength(64);
    expect(hashToken(token)).not.toBe(token);
    const jwt = generateJwt({ _id: seed.student.user._id, role: 'student' });
    expect(jwt.split('.')).toHaveLength(3);
  });

  test('distanceMeters: same point = 0, Dhaka-Chattogram ~ 214km', () => {
    expect(distanceMeters(23.8103, 90.4125, 23.8103, 90.4125)).toBe(0);
    const d = distanceMeters(23.8103, 90.4125, 22.3569, 91.7832);
    expect(d).toBeGreaterThan(200000);
    expect(d).toBeLessThan(230000);
  });

  test('errorHandler maps duplicate/validation/cast/generic errors', () => {
    const run = (err) => {
      const res = {
        statusCode: null,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; },
      };
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
      errorHandler(err, {}, res, () => {});
      spy.mockRestore();
      return res;
    };
    expect(run({ code: 11000 }).statusCode).toBe(409);
    expect(run({
      name: 'ValidationError', errors: { a: { message: 'A bad' }, b: { message: 'B bad' } },
    }).body.message).toBe('A bad, B bad');
    expect(run({ name: 'CastError' }).statusCode).toBe(400);
    expect(run(new Error('boom')).statusCode).toBe(500);
    const custom = new Error('teapot'); custom.statusCode = 418;
    expect(run(custom).statusCode).toBe(418);
  });

  test('notFound returns 404 with route info', () => {
    const res = {
      statusCode: null,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
    };
    notFound({ method: 'GET', originalUrl: '/api/xyz' }, res);
    expect(res.statusCode).toBe(404);
    expect(res.body.message).toContain('/api/xyz');
  });
});
