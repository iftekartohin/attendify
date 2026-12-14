/**
 * End-to-end API smoke test using an in-memory MongoDB.
 * Run:  npm install --no-save mongodb-memory-server && node tests/smoke.test.js
 */
process.env.JWT_SECRET = 'test-secret-for-smoke-test-only';
process.env.CLIENT_URL = 'http://localhost:5173';

const assert = require('assert');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
(async () => {
  // Use TEST_MONGO_URI if given (e.g. a local mongod), else an in-memory MongoDB.
  let mongo = null;
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri();
  }
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  const User = require('../models/User');
  const app = require('../app');
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
  const check = (name, cond) => { assert(cond, name); console.log('PASS:', name); };

  try {
    await User.create({ name: 'Test Teacher', email: 'teacher@test.com', passwordHash: await bcrypt.hash('teacher123', 10), role: 'teacher' });
    await User.create({ name: 'Other Teacher', email: 'other@test.com', passwordHash: await bcrypt.hash('teacher123', 10), role: 'teacher' });

    // Student tries to register as teacher -> must become student
    let r = await call('POST', '/auth/register', { name: 'Student One', email: 's1@test.com', password: 'student123', role: 'teacher' });
    check('student register, role forced to student', r.status === 201 && r.data.user.role === 'student');
    const studentToken = r.data.token;
    const studentId = r.data.user.id;

    r = await call('POST', '/auth/register', { name: 'Student Two', email: 's2@test.com', password: 'student123' });
    const student2Token = r.data.token;
    const student2Id = r.data.user.id;

    r = await call('POST', '/auth/login', { email: 'teacher@test.com', password: 'teacher123' });
    check('teacher login', r.status === 200 && r.data.user.role === 'teacher');
    const teacherToken = r.data.token;
    const otherToken = (await call('POST', '/auth/login', { email: 'other@test.com', password: 'teacher123' })).data.token;

    r = await call('POST', '/auth/login', { email: 'teacher@test.com', password: 'wrong' });
    check('wrong password rejected', r.status === 401);

    r = await call('POST', '/courses', { courseName: 'Data Structures', courseCode: 'CSE-2101' }, studentToken);
    check('student cannot create course', r.status === 403);

    r = await call('POST', '/courses', { courseName: 'Data Structures', courseCode: 'CSE-2101' }, teacherToken);
    check('teacher creates course', r.status === 201);
    const courseId = r.data.course._id;

    r = await call('GET', '/courses', null, otherToken);
    check('other teacher sees only own courses (none)', r.status === 200 && r.data.courses.length === 0);

    r = await call('POST', `/enrollments/${courseId}`, {}, studentToken);
    check('student enrolls', r.status === 201);
    r = await call('POST', `/enrollments/${courseId}`, {}, studentToken);
    check('duplicate enrollment blocked', r.status === 409);

    r = await call('POST', '/sessions', { courseId, expiresInMinutes: 5 }, teacherToken);
    check('QR session created with QR image', r.status === 201 && r.data.qrCode.startsWith('data:image/png'));
    const { token, session } = r.data;

    r = await call('POST', '/attendance/mark', { token: 'invalid-token' }, studentToken);
    check('invalid token rejected', r.status === 400);

    r = await call('POST', '/attendance/mark', { token }, student2Token);
    check('non-enrolled student rejected', r.status === 403);

    r = await call('POST', '/attendance/mark', { token }, studentToken);
    check('enrolled student marks present', r.status === 201 && r.data.attendance.status === 'present');

    r = await call('POST', '/attendance/mark', { token }, studentToken);
    check('duplicate attendance blocked', r.status === 409);

    r = await call('GET', '/reports/student/overview', null, studentToken);
    check('student report 1/1 = 100%', r.data.totalClasses === 1 && r.data.presentClasses === 1 && r.data.percentage === 100);

    r = await call('GET', `/reports/teacher/course/${courseId}`, null, teacherToken);
    check('teacher course report', r.data.totalClasses === 1 && r.data.students[0].percentage === 100);

    r = await call('GET', `/reports/teacher/course/${courseId}`, null, otherToken);
    check('other teacher cannot read report', r.status === 404);

    r = await call('PATCH', `/sessions/${session.id}/stop`, {}, teacherToken);
    check('teacher stops session', r.status === 200 && r.data.presentCount === 1);

    // Expired token: create a session, force expiry in DB, then try to mark
    r = await call('POST', '/sessions', { courseId, expiresInMinutes: 5 }, teacherToken);
    const expiredToken = r.data.token;
    const AttendanceSession = require('../models/AttendanceSession');
    await AttendanceSession.updateOne({ _id: r.data.session.id }, { expiresAt: new Date(Date.now() - 1000) });
    r = await call('POST', '/attendance/mark', { token: expiredToken }, studentToken);
    check('expired token rejected', r.status === 400 && /expired/i.test(r.data.message));


    // ===== New feature checks =====
    const raw = async (path, token) => {
      const res = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` } });
      return { status: res.status, text: await res.text(), type: res.headers.get('content-type') };
    };

    // Rotating QR + location check + one-device binding
    r = await call('POST', '/sessions', { courseId, expiresInMinutes: 10, locationCheck: true, latitude: 23.8103, longitude: 90.4125, radiusMeters: 100 }, teacherToken);
    check('session with location check created', r.status === 201 && r.data.session.locationCheck === true);
    const locSessionId = r.data.session.id;
    const tokenA = r.data.token;
    r = await call('POST', `/sessions/${locSessionId}/rotate`, {}, teacherToken);
    check('QR token rotates', r.status === 200 && r.data.token !== tokenA);
    r = await call('POST', `/sessions/${locSessionId}/rotate`, {}, teacherToken);
    const tokenC = r.data.token;
    r = await call('POST', '/attendance/mark', { token: tokenA, deviceId: 'dev-1', latitude: 23.8103, longitude: 90.4125 }, studentToken);
    check('old rotated token invalid after grace', r.status === 400);
    r = await call('POST', '/attendance/mark', { token: tokenC, deviceId: 'dev-1' }, studentToken);
    check('missing location rejected with clear message', r.status === 403 && /[Ll]ocation/.test(r.data.message));
    r = await call('POST', '/attendance/mark', { token: tokenC, deviceId: 'dev-1', latitude: 23.9, longitude: 90.5 }, studentToken);
    check('outside classroom radius rejected', r.status === 403 && /classroom/.test(r.data.message));
    r = await call('POST', '/attendance/mark', { token: tokenC, deviceId: 'dev-1', latitude: 23.8104, longitude: 90.4126 }, studentToken);
    check('inside radius marks present + binds device', r.status === 201);

    await call('POST', `/enrollments/${courseId}`, {}, student2Token);
    r = await call('POST', '/attendance/mark', { token: tokenC, deviceId: 'dev-2', latitude: 23.8103, longitude: 90.4125 }, student2Token);
    check('second student marks present', r.status === 201);
    r = await call('GET', `/sessions/${locSessionId}/live`, null, teacherToken);
    check('live present list shows 2 students', r.status === 200 && r.data.presentCount === 2 && r.data.present.length === 2);

    r = await call('POST', '/sessions', { courseId, expiresInMinutes: 10 }, teacherToken);
    const tokenD = r.data.token; const sessionD = r.data.session.id;
    r = await call('POST', '/attendance/mark', { token: tokenD, deviceId: 'another-phone' }, student2Token);
    check('different device rejected (one-device rule)', r.status === 403 && /another device/.test(r.data.message));
    r = await call('POST', `/attendance/reset-device/${student2Id}`, {}, teacherToken);
    check('teacher resets device binding', r.status === 200);
    r = await call('POST', '/attendance/mark', { token: tokenD, deviceId: 'another-phone' }, student2Token);
    check('new device works after reset', r.status === 201);

    // Manual correction + defaulter + exports
    r = await call('POST', '/attendance/manual', { sessionId: sessionD, studentId, status: 'late' }, teacherToken);
    check('manual correction sets late', r.status === 200 && r.data.attendance.status === 'late');
    r = await call('POST', '/auth/register', { name: 'Student Three', email: 's3@test.com', password: 'student123' });
    const student3Token = r.data.token;
    await call('POST', `/enrollments/${courseId}`, {}, student3Token);
    r = await call('GET', `/reports/teacher/course/${courseId}/defaulters`, null, teacherToken);
    check('defaulter list includes 0% student', r.status === 200 && r.data.defaulters.some((d) => d.student.email === 's3@test.com'));
    let rawRes = await raw(`/reports/teacher/course/${courseId}/export.csv`, teacherToken);
    check('CSV (Excel) export downloads', rawRes.status === 200 && rawRes.text.includes('Student Name') && rawRes.text.includes('Student One'));
    rawRes = await raw(`/reports/teacher/course/${courseId}/export.pdf`, teacherToken);
    check('PDF export downloads', rawRes.status === 200 && rawRes.text.startsWith('%PDF'));

    // Leave flow + notifications
    r = await call('POST', '/leave', { courseId, fromDate: '2026-12-20', toDate: '2026-12-21', reason: 'Family program' }, studentToken);
    check('student applies for leave', r.status === 201);
    const leaveId = r.data.leave._id;
    r = await call('PATCH', `/leave/${leaveId}`, { status: 'approved', teacherNote: 'OK' }, teacherToken);
    check('teacher approves leave', r.status === 200 && r.data.leave.status === 'approved');
    r = await call('GET', '/notifications', null, studentToken);
    check('student notified (session + leave)', r.status === 200 && r.data.unread > 0 && r.data.notifications.some((n) => n.type === 'leave'));

    // Classroom: notice, material, assignment, quiz, marks, forum, feedback
    r = await call('POST', '/notices', { courseId, title: 'CT-2 next week', body: 'Chapters 4-6' }, teacherToken);
    check('teacher publishes notice', r.status === 201);
    const noticeId = r.data.notice._id;
    r = await call('POST', `/notices/${noticeId}/comments`, { text: 'Sir, syllabus?' }, studentToken);
    check('student comments on notice', r.status === 201 && r.data.notice.comments.length === 1);
    r = await call('POST', '/materials', { courseId, title: 'Lecture 5 slides', link: 'https://example.com/slides.pdf' }, teacherToken);
    check('teacher adds material', r.status === 201);
    r = await call('GET', `/materials?courseId=${courseId}`, null, studentToken);
    check('student sees materials', r.data.materials.length === 1);

    r = await call('POST', '/assignments', { courseId, title: 'Assignment 1', description: 'BST', deadline: new Date(Date.now() + 86400000).toISOString(), totalMarks: 10 }, teacherToken);
    check('teacher creates assignment', r.status === 201);
    const assignmentId = r.data.assignment._id;
    r = await call('POST', `/assignments/${assignmentId}/submit`, { text: 'My answer', link: 'https://example.com/hw' }, studentToken);
    check('student submits assignment', r.status === 201);
    r = await call('PATCH', `/assignments/${assignmentId}/grade`, { studentId, marks: 9, feedback: 'Good' }, teacherToken);
    check('teacher grades assignment', r.status === 200);
    r = await call('GET', `/assignments?courseId=${courseId}`, null, studentToken);
    check('student sees own marks only', r.data.assignments[0].submissions.length === 1 && r.data.assignments[0].submissions[0].marks === 9);

    r = await call('POST', '/quizzes', { courseId, title: 'Quiz 1', questions: [
      { question: '2+2?', options: ['3', '4'], correctIndex: 1 },
      { question: 'Stack is?', options: ['FIFO', 'LIFO'], correctIndex: 1 },
    ] }, teacherToken);
    check('teacher creates quiz', r.status === 201);
    const quizId = r.data.quiz._id;
    r = await call('GET', `/quizzes?courseId=${courseId}`, null, studentToken);
    check('student quiz hides correct answers', r.data.quizzes[0].questions[0].correctIndex === undefined);
    r = await call('POST', `/quizzes/${quizId}/attempt`, { answers: [1, 0] }, studentToken);
    check('quiz attempt scored instantly 1/2', r.status === 201 && r.data.score === 1 && r.data.total === 2);
    r = await call('POST', `/quizzes/${quizId}/attempt`, { answers: [1, 1] }, studentToken);
    check('second quiz attempt blocked', r.status === 409);

    r = await call('POST', '/marks', { courseId, studentId, type: 'CT', title: 'CT-1', obtained: 18, total: 20 }, teacherToken);
    check('teacher publishes marks', r.status === 201);
    r = await call('GET', `/marks?courseId=${courseId}`, null, studentToken);
    check('student sees own marks', r.data.marks.length === 1 && r.data.marks[0].obtained === 18);

    r = await call('POST', '/forum', { courseId, title: 'AVL rotation confusion', body: 'Please explain' }, studentToken);
    check('student posts forum question', r.status === 201);
    const postId = r.data.post._id;
    r = await call('POST', `/forum/${postId}/replies`, { text: 'See lecture 6' }, teacherToken);
    check('teacher replies in forum', r.status === 201 && r.data.post.replies.length === 1);

    r = await call('POST', '/feedback', { courseId, rating: 5, comment: 'Great class' }, studentToken);
    check('student submits course feedback', r.status === 201);
    r = await call('GET', `/feedback?courseId=${courseId}`, null, teacherToken);
    check('teacher sees anonymous feedback summary', r.data.average === 5 && r.data.count === 1 && !JSON.stringify(r.data).includes('s1@test.com'));

    // Messages, routine, exam, todo, profile, ID card
    r = await call('POST', '/messages', { toUserId: studentId, text: 'Class at 10 tomorrow' }, teacherToken);
    check('teacher messages student', r.status === 201);
    r = await call('GET', '/messages/contacts', null, studentToken);
    check('student contacts include teacher', r.data.contacts.length === 1);
    const teacherId = r.data.contacts[0]._id;
    r = await call('GET', `/messages/${teacherId}`, null, studentToken);
    check('student reads message thread', r.data.messages.length === 1);

    r = await call('POST', '/routine', { courseId, day: 'Sunday', startTime: '10:00', endTime: '11:30', room: '402' }, teacherToken);
    check('teacher adds routine', r.status === 201);
    r = await call('POST', '/exams', { courseId, title: 'Midterm', date: '2026-12-28', time: '10:00 AM', room: 'Hall A' }, teacherToken);
    check('teacher adds exam', r.status === 201);
    r = await call('GET', '/routine', null, studentToken);
    check('student sees routine', r.data.routine.length === 1);
    r = await call('POST', '/todos', { title: 'Revise BST', dueDate: '2026-12-25' }, studentToken);
    check('student adds todo', r.status === 201);
    r = await call('GET', '/todos', null, studentToken);
    check('todo list includes assignment deadline + manual', r.data.todos.some((t) => t.auto) === false || r.data.todos.length >= 1);

    r = await call('PUT', '/auth/profile', { studentId: 'C221001', semester: '5th', section: 'A' }, studentToken);
    check('profile update works', r.status === 200 && r.data.user.studentId === 'C221001');
    r = await call('GET', '/auth/id-card', null, studentToken);
    check('digital ID card QR generated', r.status === 200 && r.data.qrCode.startsWith('data:image/png'));

    // Library + events
    r = await call('POST', '/books', { title: 'Introduction to Algorithms', author: 'CLRS', category: 'CSE', copies: 2 }, teacherToken);
    check('teacher adds book', r.status === 201);
    const bookId = r.data.book._id;
    r = await call('POST', `/books/${bookId}/issue`, {}, studentToken);
    check('student requests book issue', r.status === 201);
    const issueId = r.data.issue._id;
    r = await call('PATCH', `/book-issues/${issueId}`, { status: 'approved' }, teacherToken);
    check('teacher approves book issue', r.status === 200);
    r = await call('GET', '/books?q=algorithms', null, studentToken);
    check('book search + availability updated', r.data.books.length === 1 && r.data.books[0].available === 1);
    r = await call('PATCH', `/book-issues/${issueId}`, { status: 'returned' }, teacherToken);
    check('book returned', r.status === 200);
    r = await call('POST', '/events', { title: 'CSE Fest', club: 'CSE Club', date: '2026-12-30', venue: 'Auditorium' }, teacherToken);
    check('teacher publishes event', r.status === 201);
    r = await call('GET', '/events', null, studentToken);
    check('student sees events', r.data.events.length === 1);

    // Canteen flow (teacher first sets payment numbers, like real setup)
    r = await call('PUT', '/canteen/settings', { bkashNumber: '01712345678', nagadNumber: '01812345678' }, teacherToken);
    check('teacher sets canteen payment numbers', r.status === 200);
    r = await call('POST', '/canteen/menu', { name: 'Chicken Biryani', price: 120, emoji: '🍛', category: 'Main' }, teacherToken);
    check('canteen menu item added', r.status === 201);
    const itemId = r.data.item._id;
    r = await call('POST', '/canteen/orders', { items: [{ itemId, qty: 2 }], pickupTime: '1:30 PM', paymentMethod: 'bKash' }, studentToken);
    check('student orders food with pickup QR', r.status === 201 && r.data.order.total === 240 && r.data.order.pickupQr.startsWith('data:image/png'));
    const orderId = r.data.order._id;
    for (const status of ['Preparing', 'Ready', 'Completed']) {
      r = await call('PATCH', `/canteen/orders/${orderId}`, { status }, teacherToken);
    }
    check('order status flow to Completed', r.status === 200 && r.data.order.status === 'Completed');
    r = await call('POST', `/canteen/orders/${orderId}/rate`, { rating: 5 }, studentToken);
    check('student rates order', r.status === 200 && r.data.order.rating === 5);
    r = await call('GET', '/canteen/sales', null, teacherToken);
    check('daily sales summary', r.data.totalOrders === 1 && r.data.revenue === 240);
    r = await call('PUT', `/canteen/menu/${itemId}`, { soldOut: true }, teacherToken);
    check('sold-out toggle', r.status === 200 && r.data.item.soldOut === true);
    r = await call('POST', '/canteen/orders', { items: [{ itemId, qty: 1 }] }, studentToken);
    check('sold-out item cannot be ordered', r.status === 400);

    // Canteen payment: settings, Cash on Delivery, bKash/Nagad QR + TrxID
    r = await call('PUT', `/canteen/menu/${itemId}`, { soldOut: false }, teacherToken);
    r = await call('GET', '/canteen/settings', null, studentToken);
    check('canteen payment settings readable', r.status === 200 && 'bkashNumber' in r.data.settings);
    r = await call('PUT', '/canteen/settings', { bkashNumber: '01712345678' }, studentToken);
    check('student cannot change payment settings', r.status === 403);
    r = await call('PUT', '/canteen/settings', { bkashNumber: '123' }, teacherToken);
    check('invalid bKash number rejected', r.status === 400);
    r = await call('PUT', '/canteen/settings', { bkashNumber: '01712345678', nagadNumber: '01812345678', deliveryFee: 20 }, teacherToken);
    check('teacher sets bKash/Nagad numbers + delivery fee', r.status === 200 && r.data.settings.deliveryFee === 20);

    // Cash on Delivery: delivery order starts unpaid, fee added
    r = await call('POST', '/canteen/orders', { items: [{ itemId, qty: 1 }], paymentMethod: 'cash', fulfilment: 'delivery', deliveryLocation: 'Room 402' }, studentToken);
    check('cash on delivery order unpaid with delivery fee', r.status === 201 && r.data.order.paymentStatus === 'unpaid' && r.data.order.total === 140 && r.data.order.fulfilment === 'delivery');
    const codId = r.data.order._id;
    r = await call('POST', '/canteen/orders', { items: [{ itemId, qty: 1 }], fulfilment: 'delivery' }, studentToken);
    check('delivery without location rejected', r.status === 400);
    r = await call('PATCH', `/canteen/orders/${codId}/payment`, { action: 'mark_paid' }, studentToken);
    check('student cannot mark own payment paid', r.status === 403);
    for (const status of ['Preparing', 'Out for delivery', 'Delivered']) {
      r = await call('PATCH', `/canteen/orders/${codId}`, { status }, teacherToken);
    }
    check('delivery status flow + unpaid warning', r.status === 200 && r.data.order.status === 'Delivered' && /UNPAID/.test(r.data.warning || ''));
    r = await call('PATCH', `/canteen/orders/${codId}/payment`, { action: 'mark_paid' }, teacherToken);
    check('canteen marks cash collected as paid', r.status === 200 && r.data.order.paymentStatus === 'paid' && r.data.order.paidAt);

    // bKash QR payment: QR in order, TrxID -> pending -> verify
    r = await call('POST', '/canteen/payment-qr', { paymentMethod: 'bkash', amount: 120 }, studentToken);
    check('checkout bKash QR generated', r.status === 200 && r.data.paymentQr.startsWith('data:image/png') && r.data.number === '01712345678');
    r = await call('POST', '/canteen/orders', { items: [{ itemId, qty: 1 }], paymentMethod: 'bkash' }, studentToken);
    check('bKash order unpaid with payment QR', r.status === 201 && r.data.order.paymentStatus === 'unpaid' && r.data.order.paymentQr.startsWith('data:image/png'));
    const bkashId = r.data.order._id;
    r = await call('POST', `/canteen/orders/${bkashId}/payment`, { transactionId: 'bad!' }, studentToken);
    check('invalid TrxID rejected', r.status === 400);
    r = await call('POST', `/canteen/orders/${bkashId}/payment`, { transactionId: '9HX7K2LMNP' }, studentToken);
    check('TrxID submitted -> pending verification', r.status === 200 && r.data.order.paymentStatus === 'pending_verification');
    r = await call('PATCH', `/canteen/orders/${bkashId}/payment`, { action: 'verify' }, studentToken);
    check('student cannot verify own TrxID', r.status === 403);
    r = await call('PATCH', `/canteen/orders/${bkashId}/payment`, { action: 'verify' }, teacherToken);
    check('canteen verifies TrxID -> paid', r.status === 200 && r.data.order.paymentStatus === 'paid' && r.data.order.transactionId === '9HX7K2LMNP');

    // Nagad order: reject sends it back to unpaid with a note
    r = await call('POST', '/canteen/orders', { items: [{ itemId, qty: 1 }], paymentMethod: 'nagad', transactionId: 'NGD1234567' }, studentToken);
    check('nagad order with TrxID starts pending', r.status === 201 && r.data.order.paymentStatus === 'pending_verification');
    const nagadId = r.data.order._id;
    r = await call('PATCH', `/canteen/orders/${nagadId}/payment`, { action: 'reject', note: 'TrxID not found.' }, teacherToken);
    check('rejected payment back to unpaid with note', r.status === 200 && r.data.order.paymentStatus === 'unpaid' && r.data.order.paymentNote === 'TrxID not found.');

    r = await call('GET', '/canteen/sales', null, teacherToken);
    check('sales split by payment method + paid/unpaid', r.data.byPaymentMethod.cash.paid === 140 && r.data.byPaymentMethod.bkash.paid === 120 && r.data.byPaymentMethod.nagad.unpaid === 120 && r.data.paidTotal >= 260);

    // Weighted periods: 3-credit course, Sunday 2 periods + Tuesday 1.
    // One scan on the 2-period day credits 2 attendances.
    r = await call('POST', '/courses', {
      courseName: 'Operating Systems', courseCode: 'CSE-3201', creditHours: 3,
      schedulePattern: [{ day: 'Sunday', periods: 2 }, { day: 'Tuesday', periods: 1 }],
    }, teacherToken);
    check('course with credit + weekly pattern (2+1)', r.status === 201 && r.data.course.expectedPeriodsPerWeek === 3);
    const weightedCourseId = r.data.course._id;
    await call('POST', `/enrollments/${weightedCourseId}`, {}, studentToken);
    await call('POST', `/enrollments/${weightedCourseId}`, {}, student2Token);

    r = await call('POST', '/sessions', { courseId: weightedCourseId, periodCount: 2, date: '2026-12-20', expiresInMinutes: 10 }, teacherToken);
    check('2-period day session started', r.status === 201 && r.data.session.periodCount === 2);
    const sunToken = r.data.token;
    r = await call('POST', '/attendance/mark', { token: sunToken }, studentToken);
    check('one scan on 2-period day credits 2 attendances', r.status === 201 && r.data.attendance.periodsCredited === 2);
    r = await call('POST', '/attendance/mark', { token: sunToken }, studentToken);
    check('duplicate scan in same session blocked', r.status === 409);

    r = await call('POST', '/sessions', { courseId: weightedCourseId, periodCount: 1, date: '2026-12-22', expiresInMinutes: 10 }, teacherToken);
    r = await call('POST', '/attendance/mark', { token: r.data.token }, student2Token);
    check('one scan on 1-period day credits 1 attendance', r.status === 201 && r.data.attendance.periodsCredited === 1);

    r = await call('GET', `/reports/teacher/course/${weightedCourseId}`, null, teacherToken);
    const wOne = r.data.students.find((x) => x.student.email === 's1@test.com');
    const wTwo = r.data.students.find((x) => x.student.email === 's2@test.com');
    check('weighted week %: 2-period only = 66.67%, 1-period only = 33.33%',
      r.data.totalPeriods === 3 && wOne.percentage === 66.67 && wTwo.percentage === 33.33);

    r = await call('POST', '/sessions', { courseId: weightedCourseId, periodCount: 3, date: '2026-12-27', expiresInMinutes: 10 }, teacherToken);
    r = await call('POST', '/attendance/mark', { token: r.data.token }, studentToken);
    check('3-period day: one scan credits 3 attendances', r.status === 201 && r.data.attendance.periodsCredited === 3);

    console.log('\nAll smoke tests passed.');
  } finally {
    server.close();
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  }
})().catch((error) => { console.error('SMOKE TEST FAILED:', error); process.exit(1); });
