const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const c = require('../controllers/classroomController');
const campus = require('../controllers/campusController');

// Extra modules: classroom, communication, student tools, campus, canteen.
// Mounted at /api (after the core routers).
const router = express.Router();
router.use(protect);
const teacher = authorize('teacher');
const student = authorize('student');
// Canteen management belongs ONLY to the dedicated canteen-manager role.
// Teacher and student are both customers: they order food, see own orders.
const canteenManager = authorize('canteen');
const canteenCustomer = authorize('teacher', 'student');
// The canteen role may use ONLY canteen endpoints in this router
// (plus own notifications + profile via /api/auth). Everything else is denied.
router.use((req, res, next) => {
  if (req.user.role === 'canteen' && !req.path.startsWith('/canteen') && !req.path.startsWith('/notifications')) {
    return res.status(403).json({ message: 'Access denied. Canteen managers can only access canteen pages.' });
  }
  return next();
});

// Notifications
router.get('/notifications', c.listNotifications);
router.patch('/notifications/read-all', c.readAllNotifications);
router.patch('/notifications/:id/read', c.readNotification);

// Leave applications
router.post('/leave', student, c.createLeave);
router.get('/leave', c.listLeave);
router.patch('/leave/:id', teacher, c.decideLeave);

// Notice board + comments
router.get('/notices', c.listNotices);
router.post('/notices', teacher, c.createNotice);
router.post('/notices/:id/comments', c.commentNotice);
router.delete('/notices/:id', teacher, c.deleteNotice);

// Class materials
router.get('/materials', c.listMaterials);
router.post('/materials', teacher, c.createMaterial);
router.delete('/materials/:id', teacher, c.deleteMaterial);

// Assignments
router.get('/assignments', c.listAssignments);
router.post('/assignments', teacher, c.createAssignment);
router.post('/assignments/:id/submit', student, c.submitAssignment);
router.patch('/assignments/:id/grade', teacher, c.gradeAssignment);

// Online MCQ quiz
router.get('/quizzes', c.listQuizzes);
router.post('/quizzes', teacher, c.createQuiz);
router.post('/quizzes/:id/attempt', student, c.attemptQuiz);

// Marks / results
router.get('/marks', c.listMarks);
router.post('/marks', teacher, c.createMark);

// Course forum Q&A
router.get('/forum', c.listForum);
router.post('/forum', c.createForumPost);
router.post('/forum/:id/replies', c.replyForum);

// Teacher-student direct messages
router.get('/messages/contacts', c.messageContacts);
router.get('/messages/:userId', c.listMessages);
router.post('/messages', c.sendMessage);

// Class routine + exam schedule
router.get('/routine', c.listRoutine);
router.post('/routine', teacher, c.createRoutine);
router.delete('/routine/:id', teacher, c.deleteRoutine);
router.get('/exams', c.listExams);
router.post('/exams', teacher, c.createExam);
router.delete('/exams/:id', teacher, c.deleteExam);

// To-do list (manual + assignment deadlines)
router.get('/todos', c.listTodos);
router.post('/todos', c.createTodo);
router.patch('/todos/:id', c.updateTodo);
router.delete('/todos/:id', c.deleteTodo);

// Course feedback (anonymous summary for teacher)
router.post('/feedback', student, c.submitFeedback);
router.get('/feedback', c.feedbackSummary);

// Library
router.get('/books', campus.listBooks);
router.post('/books', teacher, campus.createBook);
router.post('/books/:id/issue', student, campus.requestIssue);
router.get('/book-issues', campus.listIssues);
router.patch('/book-issues/:id', teacher, campus.decideIssue);

// Events / club notices
router.get('/events', campus.listEvents);
router.post('/events', teacher, campus.createEvent);
router.delete('/events/:id', teacher, campus.deleteEvent);

// Campus canteen (only canteen manager manages; teacher + student order)
router.get('/canteen/menu', campus.listMenu);
router.post('/canteen/menu', canteenManager, campus.createMenuItem);
router.put('/canteen/menu/:id', canteenManager, campus.updateMenuItem);
router.delete('/canteen/menu/:id', canteenManager, campus.deleteMenuItem);
router.get('/canteen/settings', campus.getCanteenSettings);
router.put('/canteen/settings', canteenManager, campus.updateCanteenSettings);
router.post('/canteen/payment-qr', canteenCustomer, campus.paymentQr);
router.post('/canteen/orders', canteenCustomer, campus.createOrder);
router.post('/canteen/orders/:id/payment', canteenCustomer, campus.submitTransaction);
router.patch('/canteen/orders/:id/payment', canteenManager, campus.decidePayment);
router.get('/canteen/orders', campus.listOrders);
router.patch('/canteen/orders/:id', canteenManager, campus.updateOrderStatus);
router.post('/canteen/orders/:id/rate', canteenCustomer, campus.rateOrder);
router.get('/canteen/sales', canteenManager, campus.salesSummary);

module.exports = router;
