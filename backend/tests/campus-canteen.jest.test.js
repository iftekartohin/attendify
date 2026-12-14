const {
  api, auth, connectTestDb, createUser, disconnectTestDb, seedBasics,
} = require('./helpers/testDb');

let seed;
let teacher;
let student;
let canteen;
beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  teacher = auth(seed.teacher.token);
  student = auth(seed.student.token);
  const mgr = await createUser({ name: 'Canteen Mgr', email: 'mgr@test.com', role: 'canteen' });
  canteen = auth(mgr.token);
});
afterAll(disconnectTestDb);

describe('library', () => {
  let bookId;
  test('teacher adds book; student cannot; title required', async () => {
    expect((await api.post('/api/books').set(teacher).send({ author: 'CLRS' })).status).toBe(400);
    expect((await api.post('/api/books').set(student).send({ title: 'X' })).status).toBe(403);
    const created = await api.post('/api/books').set(teacher)
      .send({
        title: 'Introduction to Algorithms', author: 'CLRS', category: 'CSE', copies: 2,
      });
    expect(created.status).toBe(201);
    expect(created.body.book.available).toBe(2);
    bookId = created.body.book._id;
  });

  test('search is a plain substring match (regex characters are escaped)', async () => {
    const found = await api.get('/api/books?q=algorithms').set(student);
    expect(found.body.books).toHaveLength(1);
    // '[' would crash a raw RegExp; '.*' must not match everything
    expect((await api.get('/api/books?q=%5B').set(student)).status).toBe(200);
    const dotStar = await api.get('/api/books?q=.*').set(student);
    expect(dotStar.body.books).toHaveLength(0);
    expect(found.body.pagination.total).toBe(1);
  });

  test('issue flow: request, duplicate blocked, approve, return, invalid transitions', async () => {
    expect((await api.post('/api/books/64b64c2f4f1a2b3c4d5e6f70/issue').set(student)).status).toBe(404);
    const requested = await api.post(`/api/books/${bookId}/issue`).set(student);
    expect(requested.status).toBe(201);
    const issueId = requested.body.issue._id;
    expect((await api.post(`/api/books/${bookId}/issue`).set(student)).status).toBe(409);

    expect((await api.patch(`/api/book-issues/${issueId}`).set(teacher)
      .send({ status: 'bogus' })).status).toBe(400);
    expect((await api.patch(`/api/book-issues/${issueId}`).set(teacher)
      .send({ status: 'returned' })).status).toBe(400); // not issued yet

    const approved = await api.patch(`/api/book-issues/${issueId}`).set(teacher)
      .send({ status: 'approved' });
    expect(approved.status).toBe(200);
    const books = await api.get('/api/books').set(student);
    expect(books.body.books[0].available).toBe(1);

    expect((await api.patch(`/api/book-issues/${issueId}`).set(teacher)
      .send({ status: 'approved' })).status).toBe(400); // already approved

    const studentIssues = await api.get('/api/book-issues').set(student);
    expect(studentIssues.body.issues).toHaveLength(1);
    const teacherIssues = await api.get('/api/book-issues').set(teacher);
    expect(teacherIssues.body.issues[0].studentId.email).toBe('s1@test.com');

    expect((await api.patch(`/api/book-issues/${issueId}`).set(teacher)
      .send({ status: 'returned' })).status).toBe(200);
    const after = await api.get('/api/books').set(student);
    expect(after.body.books[0].available).toBe(2);
  });

  test('reject path', async () => {
    const requested = await api.post(`/api/books/${bookId}/issue`).set(student);
    const rejected = await api.patch(`/api/book-issues/${requested.body.issue._id}`)
      .set(teacher).send({ status: 'rejected' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.issue.status).toBe('rejected');
  });
});

describe('events', () => {
  test('create/list/delete with role checks', async () => {
    expect((await api.post('/api/events').set(teacher).send({})).status).toBe(400);
    expect((await api.post('/api/events').set(student).send({ title: 'Party' })).status).toBe(403);
    const created = await api.post('/api/events').set(teacher)
      .send({
        title: 'CSE Fest', club: 'CSE Club', date: '2026-12-30', venue: 'Auditorium',
      });
    expect(created.status).toBe(201);
    const list = await api.get('/api/events').set(student);
    expect(list.body.events).toHaveLength(1);
    expect(list.body.pagination.total).toBe(1);
    expect((await api.delete(`/api/events/${created.body.event._id}`).set(teacher)).status).toBe(200);
    expect((await api.delete(`/api/events/${created.body.event._id}`).set(teacher)).status).toBe(404);
  });
});

describe('canteen menu + settings', () => {
  let itemId;
  test('menu CRUD + price validation', async () => {
    expect((await api.post('/api/canteen/menu').set(canteen).send({ name: 'X' })).status).toBe(400);
    expect((await api.post('/api/canteen/menu').set(canteen)
      .send({ name: 'X', price: -5 })).status).toBe(400);
    expect((await api.post('/api/canteen/menu').set(student)
      .send({ name: 'X', price: 10 })).status).toBe(403);

    const created = await api.post('/api/canteen/menu').set(canteen)
      .send({
        name: 'Chicken Biryani', price: 120, emoji: '🍛', category: 'Main',
      });
    expect(created.status).toBe(201);
    itemId = created.body.item._id;

    const menu = await api.get('/api/canteen/menu').set(student);
    expect(menu.body.items).toHaveLength(1);
    expect(menu.body.pagination.total).toBe(1);

    expect((await api.put(`/api/canteen/menu/${itemId}`).set(canteen)
      .send({ price: 'abc' })).status).toBe(400);
    const updated = await api.put(`/api/canteen/menu/${itemId}`).set(canteen)
      .send({ price: 130, soldOut: true });
    expect(updated.body.item.price).toBe(130);
    expect(updated.body.item.soldOut).toBe(true);
    await api.put(`/api/canteen/menu/${itemId}`).set(canteen).send({ price: 120, soldOut: false });
    expect((await api.put('/api/canteen/menu/64b64c2f4f1a2b3c4d5e6f70').set(canteen)
      .send({ price: 1 })).status).toBe(404);
  });

  test('payment settings: readable by all, writable only by canteen manager, number validated', async () => {
    const settings = await api.get('/api/canteen/settings').set(student);
    expect(settings.status).toBe(200);
    expect(settings.body.settings).toHaveProperty('bkashNumber');

    expect((await api.put('/api/canteen/settings').set(student)
      .send({ bkashNumber: '01712345678' })).status).toBe(403);
    expect((await api.put('/api/canteen/settings').set(canteen)
      .send({ bkashNumber: '123' })).status).toBe(400);

    const saved = await api.put('/api/canteen/settings').set(canteen)
      .send({
        bkashNumber: '01712345678', nagadNumber: '01812345678', deliveryFee: 20,
      });
    expect(saved.status).toBe(200);
    expect(saved.body.settings.deliveryFee).toBe(20);
    expect(saved.body.settings.usingDemoNumbers).toBe(false);
  });

  test('checkout payment QR: cash rejected, bKash QR generated', async () => {
    expect((await api.post('/api/canteen/payment-qr').set(student)
      .send({ paymentMethod: 'cash', amount: 120 })).status).toBe(400);
    const qr = await api.post('/api/canteen/payment-qr').set(student)
      .send({ paymentMethod: 'bkash', amount: 120 });
    expect(qr.status).toBe(200);
    expect(qr.body.number).toBe('01712345678');
    expect(qr.body.paymentQr).toMatch(/^data:image\/png/);
  });

  // expose itemId to the orders suite below via closure on describe scope
  test('orders: cash on delivery lifecycle + unpaid warning + mark paid', async () => {
    expect((await api.post('/api/canteen/orders').set(student).send({ items: [] })).status).toBe(400);
    expect((await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId, qty: 1 }], fulfilment: 'delivery' })).status).toBe(400);
    expect((await api.post('/api/canteen/orders').set(canteen)
      .send({ items: [{ itemId, qty: 1 }] })).status).toBe(403);

    const placed = await api.post('/api/canteen/orders').set(student)
      .send({
        items: [{ itemId, qty: 1 }],
        paymentMethod: 'cash',
        fulfilment: 'delivery',
        deliveryLocation: 'Room 402',
      });
    expect(placed.status).toBe(201);
    expect(placed.body.order.subtotal).toBe(120);
    expect(placed.body.order.deliveryFee).toBe(20);
    expect(placed.body.order.total).toBe(140); // 120 + 20 delivery charge
    expect(placed.body.order.paymentStatus).toBe('unpaid');
    expect(placed.body.order.pickupQr).toMatch(/^data:image\/png/);
    const orderId = placed.body.order._id;

    expect((await api.patch(`/api/canteen/orders/${orderId}`).set(canteen)
      .send({ status: 'Flying' })).status).toBe(400);
    let res;
    for (const status of ['Preparing', 'Out for delivery', 'Delivered']) {
      // eslint-disable-next-line no-await-in-loop
      res = await api.patch(`/api/canteen/orders/${orderId}`).set(canteen).send({ status });
    }
    expect(res.body.order.status).toBe('Delivered');
    expect(res.body.warning).toMatch(/UNPAID/);

    expect((await api.patch(`/api/canteen/orders/${orderId}/payment`).set(student)
      .send({ action: 'mark_paid' })).status).toBe(403);
    const paid = await api.patch(`/api/canteen/orders/${orderId}/payment`).set(canteen)
      .send({ action: 'mark_paid' });
    expect(paid.body.order.paymentStatus).toBe('paid');
    expect(paid.body.order.paidAt).toBeTruthy();

    const rated = await api.post(`/api/canteen/orders/${orderId}/rate`).set(student)
      .send({ rating: 5 });
    expect(rated.body.order.rating).toBe(5);
    expect((await api.post('/api/canteen/orders/64b64c2f4f1a2b3c4d5e6f70/rate')
      .set(student).send({ rating: 5 })).status).toBe(404);
  });

  test('orders: bKash QR + TrxID submit/verify; nagad reject; sales split', async () => {
    const placed = await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId, qty: 1 }], paymentMethod: 'bkash' });
    expect(placed.status).toBe(201);
    expect(placed.body.order.paymentQr).toMatch(/^data:image\/png/);
    const orderId = placed.body.order._id;

    expect((await api.post(`/api/canteen/orders/${orderId}/payment`).set(student)
      .send({ transactionId: 'bad!' })).status).toBe(400);
    const submitted = await api.post(`/api/canteen/orders/${orderId}/payment`).set(student)
      .send({ transactionId: '9HX7K2LMNP' });
    expect(submitted.body.order.paymentStatus).toBe('pending_verification');

    expect((await api.patch(`/api/canteen/orders/${orderId}/payment`).set(canteen)
      .send({ action: 'bogus' })).status).toBe(400);
    const verified = await api.patch(`/api/canteen/orders/${orderId}/payment`).set(canteen)
      .send({ action: 'verify' });
    expect(verified.body.order.paymentStatus).toBe('paid');
    // already paid: submit + reject both refused
    expect((await api.post(`/api/canteen/orders/${orderId}/payment`).set(student)
      .send({ transactionId: 'ABC1234567' })).status).toBe(400);
    expect((await api.patch(`/api/canteen/orders/${orderId}/payment`).set(canteen)
      .send({ action: 'reject' })).status).toBe(400);

    const nagad = await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId, qty: 1 }], paymentMethod: 'nagad', transactionId: 'NGD1234567' });
    expect(nagad.body.order.paymentStatus).toBe('pending_verification');
    const rejected = await api.patch(`/api/canteen/orders/${nagad.body.order._id}/payment`)
      .set(canteen).send({ action: 'reject', note: 'TrxID not found.' });
    expect(rejected.body.order.paymentStatus).toBe('unpaid');
    expect(rejected.body.order.paymentNote).toBe('TrxID not found.');

    const myOrders = await api.get('/api/canteen/orders').set(student);
    expect(myOrders.body.orders.length).toBe(3);
    expect(myOrders.body.pagination.total).toBe(3);
    const otherOrders = await api.get('/api/canteen/orders').set(auth(seed.student2.token));
    expect(otherOrders.body.orders).toHaveLength(0);
    const allOrders = await api.get('/api/canteen/orders').set(canteen);
    expect(allOrders.body.orders.length).toBe(3);

    const sales = await api.get('/api/canteen/sales').set(canteen);
    expect(sales.status).toBe(200);
    expect(sales.body.byPaymentMethod.cash.paid).toBe(140);
    expect(sales.body.byPaymentMethod.bkash.paid).toBe(120);
    expect(sales.body.byPaymentMethod.nagad.unpaid).toBe(120);
    expect((await api.get('/api/canteen/sales').set(student)).status).toBe(403);
  });

  test('sold-out item cannot be ordered; menu item delete', async () => {
    await api.put(`/api/canteen/menu/${itemId}`).set(canteen).send({ soldOut: true });
    expect((await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId, qty: 1 }] })).status).toBe(400);
    expect((await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId: '64b64c2f4f1a2b3c4d5e6f70', qty: 1 }] })).status).toBe(400);
    expect((await api.delete(`/api/canteen/menu/${itemId}`).set(canteen)).status).toBe(200);
    expect((await api.delete(`/api/canteen/menu/${itemId}`).set(canteen)).status).toBe(404);
  });

  test('pickup order cannot go out for delivery; cash order needs no TrxID', async () => {
    const created = await api.post('/api/canteen/menu').set(canteen)
      .send({ name: 'Singara', price: 30, category: 'Snacks' });
    const placed = await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId: created.body.item._id, qty: 2 }], paymentMethod: 'cash' });
    expect(placed.body.order.deliveryFee).toBe(0); // pickup is free
    expect(placed.body.order.total).toBe(60);
    expect((await api.patch(`/api/canteen/orders/${placed.body.order._id}`).set(canteen)
      .send({ status: 'Out for delivery' })).status).toBe(400);
    expect((await api.post(`/api/canteen/orders/${placed.body.order._id}/payment`).set(student)
      .send({ transactionId: 'ABC1234567' })).status).toBe(400);
  });

  test('teacher is a customer: can order/TrxID/rate, no management access', async () => {
    const item = await api.post('/api/canteen/menu').set(canteen)
      .send({ name: 'Teacher Tea', price: 30, category: 'Drinks' });
    const itemId2 = item.body.item._id;
    // Teacher orders like a student (pickup + bKash QR + TrxID + rate)
    expect((await api.post('/api/canteen/payment-qr').set(teacher)
      .send({ paymentMethod: 'bkash', amount: 30 })).status).toBe(200);
    const placed = await api.post('/api/canteen/orders').set(teacher)
      .send({ items: [{ itemId: itemId2, qty: 1 }], paymentMethod: 'bkash' });
    expect(placed.status).toBe(201);
    const oid = placed.body.order._id;
    const submitted = await api.post(`/api/canteen/orders/${oid}/payment`).set(teacher)
      .send({ transactionId: 'TCHR123456' });
    expect(submitted.body.order.paymentStatus).toBe('pending_verification');
    expect((await api.post(`/api/canteen/orders/${oid}/rate`).set(teacher)
      .send({ rating: 4 })).status).toBe(200);
    // Teacher sees ONLY own orders, not everyone's
    const mine = await api.get('/api/canteen/orders').set(teacher);
    expect(mine.body.orders.every((o) => String(o.studentId._id || o.studentId) === String(seed.teacher.user._id))).toBe(true);
    expect(mine.body.orders.some((o) => o._id === oid)).toBe(true);
    // Management is canteen-manager only: teacher gets 403 everywhere
    expect((await api.post('/api/canteen/menu').set(teacher)
      .send({ name: 'X', price: 10 })).status).toBe(403);
    expect((await api.put(`/api/canteen/menu/${itemId2}`).set(teacher)
      .send({ price: 1 })).status).toBe(403);
    expect((await api.delete(`/api/canteen/menu/${itemId2}`).set(teacher)).status).toBe(403);
    expect((await api.put('/api/canteen/settings').set(teacher)
      .send({ deliveryFee: 5 })).status).toBe(403);
    expect((await api.patch(`/api/canteen/orders/${oid}`).set(teacher)
      .send({ status: 'Preparing' })).status).toBe(403);
    expect((await api.patch(`/api/canteen/orders/${oid}/payment`).set(teacher)
      .send({ action: 'verify' })).status).toBe(403);
    expect((await api.get('/api/canteen/sales').set(teacher)).status).toBe(403);
    // Teacher can also pay Cash on Delivery like a student
    const cod = await api.post('/api/canteen/orders').set(teacher)
      .send({ items: [{ itemId: itemId2, qty: 1 }], paymentMethod: 'cash',
        fulfilment: 'delivery', deliveryLocation: 'Teachers Room' });
    expect(cod.status).toBe(201);
    expect(cod.body.order.paymentMethod).toBe('cash');
    expect(cod.body.order.paymentStatus).toBe('unpaid');
    expect(cod.body.order.total).toBe(50); // 30 + 20 delivery charge
    // Canteen manager can still verify the teacher's payment
    expect((await api.patch(`/api/canteen/orders/${oid}/payment`).set(canteen)
      .send({ action: 'verify' })).status).toBe(200);
  });
});

describe('canteen manager role (separate from teacher)', () => {
  test('canteen role manages canteen only; blocked from teacher/student areas', async () => {
    const mgr = await createUser({ name: 'Canteen Mgr', email: 'canteen@test.com', role: 'canteen' });
    const canteen = auth(mgr.token);

    // Can do canteen management: menu, settings (incl. delivery charge), sales, orders
    const item = await api.post('/api/canteen/menu').set(canteen)
      .send({ name: 'Tea', price: 20, category: 'Drinks' });
    expect(item.status).toBe(201);
    const settings = await api.put('/api/canteen/settings').set(canteen).send({ deliveryFee: 20 });
    expect(settings.status).toBe(200);
    expect(settings.body.settings.deliveryFee).toBe(20);
    expect((await api.get('/api/canteen/sales').set(canteen)).status).toBe(200);
    expect((await api.get('/api/canteen/orders').set(canteen)).status).toBe(200);

    // Delivery order total includes the ৳20 charge; canteen updates status + payment
    const placed = await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId: item.body.item._id, qty: 2 }], fulfilment: 'delivery', deliveryLocation: 'Room 101' });
    expect(placed.body.order.subtotal).toBe(40);
    expect(placed.body.order.deliveryFee).toBe(20);
    expect(placed.body.order.total).toBe(60);
    expect((await api.patch(`/api/canteen/orders/${placed.body.order._id}`).set(canteen)
      .send({ status: 'Preparing' })).status).toBe(200);
    expect((await api.patch(`/api/canteen/orders/${placed.body.order._id}/payment`).set(canteen)
      .send({ action: 'mark_paid' })).status).toBe(200);

    // Cannot order as a student, and cannot touch teacher/course/classroom areas
    expect((await api.post('/api/canteen/orders').set(canteen)
      .send({ items: [{ itemId: item.body.item._id, qty: 1 }] })).status).toBe(403);
    expect((await api.get('/api/courses').set(canteen)).status).toBe(403);
    expect((await api.get('/api/reports/teacher/overview').set(canteen)).status).toBe(403);
    expect((await api.get('/api/attendance/my').set(canteen)).status).toBe(403);
    expect((await api.get('/api/notices').set(canteen)).status).toBe(403);
    expect((await api.get('/api/books').set(canteen)).status).toBe(403);
    expect((await api.post('/api/sessions').set(canteen).send({})).status).toBe(403);
    // Own profile still works
    expect((await api.get('/api/auth/me').set(canteen)).body.user.role).toBe('canteen');

    // New-order notification reached ONLY the canteen manager (bell), not teacher
    const canteenNotes = await api.get('/api/notifications').set(canteen);
    expect(canteenNotes.status).toBe(200);
    expect(canteenNotes.body.unread).toBeGreaterThanOrEqual(1);
    expect(canteenNotes.body.notifications.some((n) => /New canteen order/.test(n.title))).toBe(true);
    const teacherNotes = await api.get('/api/notifications').set(teacher);
    expect(teacherNotes.body.notifications.some((n) => /New canteen order/.test(n.title))).toBe(false);
  });
});

describe('canteen stock quantity', () => {
  test('stock decrements on order, 0 = sold out, unlimited stays unlimited', async () => {
    const mgr = await createUser({ name: 'Stock Mgr', email: 'stock@test.com', role: 'canteen' });
    const canteen = auth(mgr.token);
    const limited = await api.post('/api/canteen/menu').set(canteen)
      .send({ name: 'Limited Biryani', price: 100, stock: 2 });
    expect(limited.status).toBe(201);
    expect(limited.body.item.stock).toBe(2);
    expect((await api.post('/api/canteen/menu').set(canteen)
      .send({ name: 'Bad Stock', price: 10, stock: -1 })).status).toBe(400);
    const limitedId = limited.body.item._id;

    // Ordering more than stock is refused
    expect((await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId: limitedId, qty: 3 }] })).status).toBe(400);
    // Order both -> stock 0 -> sold out, cannot order again
    expect((await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId: limitedId, qty: 2 }] })).status).toBe(201);
    const menu = await api.get('/api/canteen/menu?limit=100').set(student);
    const after = menu.body.items.find((i) => i._id === limitedId);
    expect(after.stock).toBe(0);
    expect(after.soldOut).toBe(true);
    expect((await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId: limitedId, qty: 1 }] })).status).toBe(400);
    // Restock makes it available again
    const restocked = await api.put(`/api/canteen/menu/${limitedId}`).set(canteen).send({ stock: 5 });
    expect(restocked.body.item.stock).toBe(5);
    expect(restocked.body.item.soldOut).toBe(false);

    // No stock set = unlimited, ordering does not create a limit
    const unlimited = await api.post('/api/canteen/menu').set(canteen)
      .send({ name: 'Unlimited Tea', price: 20 });
    expect(unlimited.body.item.stock).toBeNull();
    expect((await api.post('/api/canteen/orders').set(student)
      .send({ items: [{ itemId: unlimited.body.item._id, qty: 5 }] })).status).toBe(201);
    const menu2 = await api.get('/api/canteen/menu?limit=100').set(student);
    expect(menu2.body.items.find((i) => i._id === unlimited.body.item._id).stock).toBeNull();
  });
});
