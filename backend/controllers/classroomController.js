const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const {
  Notification, Leave, Notice, Material, Assignment, Quiz, Mark,
  ForumPost, Message, Routine, Exam, Todo, Feedback,
} = require('../models/Extras');
const { notify, notifyCourseStudents } = require('../utils/notify');
const { parsePagination, paginateArray } = require('../utils/pagination');

// ---------- helpers ----------
// Teacher may access own courses; student may access enrolled courses.
const accessibleCourse = async (user, courseId) => {
  if (!courseId) return null;
  const course = await Course.findById(courseId).catch(() => null);
  if (!course) return null;
  if (user.role === 'teacher') return String(course.teacherId) === String(user._id) ? course : null;
  const enrolled = await Enrollment.findOne({ studentId: user._id, courseId: course._id });
  return enrolled ? course : null;
};
const ownCourse = async (user, courseId) => {
  const course = await accessibleCourse(user, courseId);
  return course && user.role === 'teacher' ? course : null;
};
const noCourse = (res) => res.status(404).json({ message: 'Course not found or you do not have access to it.' });
const wrap = (fn) => async (req, res, next) => { try { await fn(req, res, next); } catch (e) { next(e); } };

// ---------- notifications ----------
const listNotifications = wrap(async (req, res) => {
  const pg = parsePagination(req, { defaultLimit: 100 });
  const filter = { userId: req.user._id };
  const [total, unread, notifications] = await Promise.all([
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, read: false }),
    pg.apply(Notification.find(filter).sort({ createdAt: -1 })),
  ]);
  res.json({ notifications, unread, pagination: pg.meta(total, notifications.length) });
});
const readAllNotifications = wrap(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
  res.json({ message: 'All notifications marked as read.' });
});
const readNotification = wrap(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, userId: req.user._id }, { read: true });
  res.json({ message: 'Notification marked as read.' });
});

// ---------- leave ----------
const createLeave = wrap(async (req, res) => {
  const { courseId, fromDate, toDate, reason } = req.body || {};
  if (!fromDate || !toDate || !reason) return res.status(400).json({ message: 'fromDate, toDate and reason are required.' });
  const course = await accessibleCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const leave = await Leave.create({ studentId: req.user._id, courseId: course._id, fromDate, toDate, reason });
  await notify(course.teacherId, 'leave', 'New leave application', `${req.user.name} applied for leave in ${course.courseCode}.`, '/teacher/leave');
  res.status(201).json({ message: 'Leave application submitted.', leave });
});
const listLeave = wrap(async (req, res) => {
  let filter;
  if (req.user.role === 'student') filter = { studentId: req.user._id };
  else {
    const courses = await Course.find({ teacherId: req.user._id }).select('_id').lean();
    filter = { courseId: { $in: courses.map((c) => c._id) } };
  }
  const pg = parsePagination(req);
  const total = await Leave.countDocuments(filter);
  const leaves = await pg.apply(Leave.find(filter)
    .populate('studentId', 'name email studentId')
    .populate('courseId', 'courseName courseCode')
    .sort({ createdAt: -1 }));
  res.json({ leaves, pagination: pg.meta(total, leaves.length) });
});
const decideLeave = wrap(async (req, res) => {
  const { status, teacherNote } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'status must be approved or rejected.' });
  const leave = await Leave.findById(req.params.id).populate('courseId', 'courseCode teacherId');
  if (!leave || String(leave.courseId.teacherId) !== String(req.user._id)) return res.status(404).json({ message: 'Leave application not found.' });
  leave.status = status;
  if (teacherNote) leave.teacherNote = teacherNote;
  await leave.save();
  await notify(leave.studentId, 'leave', `Leave ${status}`, `Your leave for ${leave.courseId.courseCode} was ${status}.`, '/student/leave');
  res.json({ message: `Leave ${status}.`, leave });
});

// ---------- notices ----------
const listNotices = wrap(async (req, res) => {
  const course = await accessibleCourse(req.user, req.query.courseId);
  if (!course) return noCourse(res);
  const pg = parsePagination(req);
  const total = await Notice.countDocuments({ courseId: course._id });
  const notices = await pg.apply(Notice.find({ courseId: course._id }).sort({ createdAt: -1 }));
  res.json({ notices, pagination: pg.meta(total, notices.length) });
});
const createNotice = wrap(async (req, res) => {
  const { courseId, title, body } = req.body || {};
  if (!title) return res.status(400).json({ message: 'Title is required.' });
  const course = await ownCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const notice = await Notice.create({ courseId: course._id, teacherId: req.user._id, title, body });
  await notifyCourseStudents(course._id, 'notice', `Notice: ${title}`, `${course.courseCode} — ${body || ''}`, '/student/classroom');
  res.status(201).json({ notice });
});
const commentNotice = wrap(async (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ message: 'Comment text is required.' });
  const notice = await Notice.findById(req.params.id);
  if (!notice) return res.status(404).json({ message: 'Notice not found.' });
  if (!(await accessibleCourse(req.user, notice.courseId))) return noCourse(res);
  notice.comments.push({ userId: req.user._id, name: req.user.name, text });
  await notice.save();
  res.status(201).json({ notice });
});
const deleteNotice = wrap(async (req, res) => {
  const notice = await Notice.findOne({ _id: req.params.id, teacherId: req.user._id });
  if (!notice) return res.status(404).json({ message: 'Notice not found.' });
  await notice.deleteOne();
  res.json({ message: 'Notice deleted.' });
});

// ---------- materials ----------
const listMaterials = wrap(async (req, res) => {
  const course = await accessibleCourse(req.user, req.query.courseId);
  if (!course) return noCourse(res);
  const pg = parsePagination(req);
  const total = await Material.countDocuments({ courseId: course._id });
  const materials = await pg.apply(Material.find({ courseId: course._id }).sort({ createdAt: -1 }));
  res.json({ materials, pagination: pg.meta(total, materials.length) });
});
const createMaterial = wrap(async (req, res) => {
  const { courseId, title, link, description } = req.body || {};
  if (!title) return res.status(400).json({ message: 'Title is required.' });
  const course = await ownCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const material = await Material.create({ courseId: course._id, teacherId: req.user._id, title, link, description });
  await notifyCourseStudents(course._id, 'notice', `New material: ${title}`, course.courseCode, '/student/classroom');
  res.status(201).json({ material });
});
const deleteMaterial = wrap(async (req, res) => {
  const material = await Material.findOne({ _id: req.params.id, teacherId: req.user._id });
  if (!material) return res.status(404).json({ message: 'Material not found.' });
  await material.deleteOne();
  res.json({ message: 'Material deleted.' });
});

// ---------- assignments ----------
const listAssignments = wrap(async (req, res) => {
  const course = await accessibleCourse(req.user, req.query.courseId);
  if (!course) return noCourse(res);
  const assignments = await Assignment.find({ courseId: course._id }).sort({ deadline: 1 }).lean();
  // Students only see their own submission.
  const shaped = assignments.map((a) => req.user.role === 'teacher'
    ? a
    : { ...a, submissions: a.submissions.filter((s) => String(s.studentId) === String(req.user._id)) });
  if (req.user.role === 'teacher') {
    const names = await User.find({ _id: { $in: shaped.flatMap((a) => a.submissions.map((s) => s.studentId)) } }).select('name email').lean();
    const byId = Object.fromEntries(names.map((n) => [String(n._id), n]));
    shaped.forEach((a) => a.submissions.forEach((s) => { s.student = byId[String(s.studentId)] || null; }));
  }
  const { items, pagination } = paginateArray(req, shaped);
  res.json({ assignments: items, pagination });
});
const createAssignment = wrap(async (req, res) => {
  const { courseId, title, description, deadline, totalMarks } = req.body || {};
  if (!title || !deadline) return res.status(400).json({ message: 'Title and deadline are required.' });
  const course = await ownCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const assignment = await Assignment.create({
    courseId: course._id, teacherId: req.user._id, title, description, deadline,
    totalMarks: Number(totalMarks) || 10,
  });
  await notifyCourseStudents(course._id, 'assignment', `New assignment: ${title}`, `${course.courseCode} · deadline ${new Date(deadline).toLocaleDateString()}`, '/student/classroom');
  res.status(201).json({ assignment });
});
const submitAssignment = wrap(async (req, res) => {
  const { text, link } = req.body || {};
  if (!text && !link) return res.status(400).json({ message: 'Write an answer or provide a link.' });
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });
  if (!(await accessibleCourse(req.user, assignment.courseId))) return noCourse(res);
  const existing = assignment.submissions.find((s) => String(s.studentId) === String(req.user._id));
  if (existing) { existing.text = text || ''; existing.link = link || ''; existing.submittedAt = new Date(); }
  else assignment.submissions.push({ studentId: req.user._id, text, link });
  await assignment.save();
  await notify(assignment.teacherId, 'assignment', 'Assignment submitted', `${req.user.name} submitted "${assignment.title}".`, '/teacher/classroom');
  res.status(201).json({ message: 'Assignment submitted.', assignment });
});
const gradeAssignment = wrap(async (req, res) => {
  const { studentId, marks, feedback } = req.body || {};
  if (marks === undefined || !Number.isFinite(Number(marks)) || Number(marks) < 0) {
    return res.status(400).json({ message: 'Marks must be a number of 0 or more.' });
  }
  const assignment = await Assignment.findOne({ _id: req.params.id, teacherId: req.user._id });
  if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });
  const sub = assignment.submissions.find((s) => String(s.studentId) === String(studentId));
  if (!sub) return res.status(404).json({ message: 'Submission not found.' });
  sub.marks = Number(marks);
  sub.feedback = feedback || '';
  await assignment.save();
  await notify(studentId, 'assignment', 'Assignment graded', `"${assignment.title}": ${sub.marks}/${assignment.totalMarks}`, '/student/classroom');
  res.json({ message: 'Marks saved.', assignment });
});

// ---------- quiz ----------
const shapeQuiz = (quiz, user) => {
  const q = quiz.toObject ? quiz.toObject() : quiz;
  if (user.role === 'teacher') return q;
  const mine = q.attempts.find((a) => String(a.studentId) === String(user._id));
  return {
    ...q,
    questions: q.questions.map((qq) => ({ question: qq.question, options: qq.options })),
    attempts: undefined,
    myAttempt: mine ? { score: mine.score, total: mine.total, submittedAt: mine.submittedAt } : null,
  };
};
const listQuizzes = wrap(async (req, res) => {
  const course = await accessibleCourse(req.user, req.query.courseId);
  if (!course) return noCourse(res);
  const quizzes = await Quiz.find({ courseId: course._id }).sort({ createdAt: -1 });
  if (req.user.role === 'teacher') {
    const names = await User.find({ _id: { $in: quizzes.flatMap((q) => q.attempts.map((a) => a.studentId)) } }).select('name email').lean();
    const byId = Object.fromEntries(names.map((n) => [String(n._id), n]));
    const shaped = quizzes.map((q) => {
      const obj = q.toObject();
      obj.attempts = obj.attempts.map((a) => ({ ...a, student: byId[String(a.studentId)] || null }));
      return obj;
    });
    const { items, pagination } = paginateArray(req, shaped);
    return res.json({ quizzes: items, pagination });
  }
  const { items, pagination } = paginateArray(req, quizzes.map((q) => shapeQuiz(q, req.user)));
  res.json({ quizzes: items, pagination });
});
const createQuiz = wrap(async (req, res) => {
  const { courseId, title, questions } = req.body || {};
  if (!title || !Array.isArray(questions) || questions.length === 0) {
    return res.status(400).json({ message: 'Title and at least one question are required.' });
  }
  const badQuestion = questions.some((q) => !q || typeof q.question !== 'string' || !q.question.trim()
    || !Array.isArray(q.options) || q.options.length < 2
    || !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= q.options.length);
  if (badQuestion) {
    return res.status(400).json({ message: 'Each question needs text, at least two options and a valid correct option.' });
  }
  const course = await ownCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const quiz = await Quiz.create({ courseId: course._id, teacherId: req.user._id, title, questions });
  await notifyCourseStudents(course._id, 'quiz', `New quiz: ${title}`, course.courseCode, '/student/classroom');
  res.status(201).json({ quiz: shapeQuiz(quiz, req.user) });
});
const attemptQuiz = wrap(async (req, res) => {
  const { answers } = req.body || {};
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });
  if (!(await accessibleCourse(req.user, quiz.courseId))) return noCourse(res);
  if (quiz.attempts.some((a) => String(a.studentId) === String(req.user._id))) {
    return res.status(409).json({ message: 'You have already attempted this quiz.' });
  }
  const given = Array.isArray(answers) ? answers : [];
  const score = quiz.questions.reduce((sum, q, i) => sum + (Number(given[i]) === q.correctIndex ? 1 : 0), 0);
  quiz.attempts.push({ studentId: req.user._id, answers: given, score, total: quiz.questions.length });
  await quiz.save();
  res.status(201).json({ message: 'Quiz submitted.', score, total: quiz.questions.length });
});

// ---------- marks ----------
const listMarks = wrap(async (req, res) => {
  const course = await accessibleCourse(req.user, req.query.courseId);
  if (!course) return noCourse(res);
  const filter = { courseId: course._id };
  if (req.user.role === 'student') filter.studentId = req.user._id;
  const pg = parsePagination(req);
  const total = await Mark.countDocuments(filter);
  const marks = await pg.apply(Mark.find(filter).populate('studentId', 'name email studentId').sort({ createdAt: -1 }));
  res.json({ marks, pagination: pg.meta(total, marks.length) });
});
const createMark = wrap(async (req, res) => {
  const { courseId, studentId, type, title, obtained, total } = req.body || {};
  if (!studentId || !title || obtained === undefined || !total) {
    return res.status(400).json({ message: 'studentId, title, obtained and total are required.' });
  }
  if (!Number.isFinite(Number(obtained)) || !Number.isFinite(Number(total))
    || Number(total) <= 0 || Number(obtained) < 0 || Number(obtained) > Number(total)) {
    return res.status(400).json({ message: 'Obtained marks must be between 0 and the total marks.' });
  }
  const course = await ownCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const enrolled = await Enrollment.findOne({ studentId, courseId: course._id });
  if (!enrolled) return res.status(400).json({ message: 'Student is not enrolled in this course.' });
  const mark = await Mark.create({
    courseId: course._id, teacherId: req.user._id, studentId,
    type: type || 'CT', title, obtained: Number(obtained), total: Number(total),
  });
  await notify(studentId, 'marks', 'New marks published', `${course.courseCode} ${title}: ${obtained}/${total}`, '/student/classroom');
  res.status(201).json({ mark });
});

// ---------- forum ----------
const listForum = wrap(async (req, res) => {
  const course = await accessibleCourse(req.user, req.query.courseId);
  if (!course) return noCourse(res);
  const pg = parsePagination(req);
  const total = await ForumPost.countDocuments({ courseId: course._id });
  const posts = await pg.apply(ForumPost.find({ courseId: course._id }).sort({ createdAt: -1 }));
  res.json({ posts, pagination: pg.meta(total, posts.length) });
});
const createForumPost = wrap(async (req, res) => {
  const { courseId, title, body } = req.body || {};
  if (!title) return res.status(400).json({ message: 'Title is required.' });
  const course = await accessibleCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const post = await ForumPost.create({
    courseId: course._id, authorId: req.user._id, authorName: req.user.name, authorRole: req.user.role, title, body,
  });
  res.status(201).json({ post });
});
const replyForum = wrap(async (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ message: 'Reply text is required.' });
  const post = await ForumPost.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (!(await accessibleCourse(req.user, post.courseId))) return noCourse(res);
  post.replies.push({ authorId: req.user._id, authorName: req.user.name, authorRole: req.user.role, text });
  await post.save();
  if (String(post.authorId) !== String(req.user._id)) {
    await notify(post.authorId, 'message', 'New forum reply', `${req.user.name} replied to "${post.title}".`, req.user.role === 'teacher' ? '/student/classroom' : '/teacher/classroom');
  }
  res.status(201).json({ post });
});

// ---------- direct messages ----------
const messageContacts = wrap(async (req, res) => {
  let contacts = [];
  if (req.user.role === 'teacher') {
    const courses = await Course.find({ teacherId: req.user._id }).select('_id').lean();
    const enrollments = await Enrollment.find({ courseId: { $in: courses.map((c) => c._id) } }).select('studentId').lean();
    contacts = await User.find({ _id: { $in: [...new Set(enrollments.map((e) => String(e.studentId)))] } }).select('name email role').lean();
  } else {
    const enrollments = await Enrollment.find({ studentId: req.user._id }).populate('courseId', 'teacherId').lean();
    const teacherIds = [...new Set(enrollments.map((e) => String(e.courseId?.teacherId)).filter(Boolean))];
    contacts = await User.find({ _id: { $in: teacherIds } }).select('name email role').lean();
  }
  res.json({ contacts });
});
const listMessages = wrap(async (req, res) => {
  const otherId = req.params.userId;
  const filter = { $or: [{ fromId: req.user._id, toId: otherId }, { fromId: otherId, toId: req.user._id }] };
  const pg = parsePagination(req);
  const total = await Message.countDocuments(filter);
  const messages = await pg.apply(Message.find(filter).sort({ createdAt: 1 }));
  await Message.updateMany({ fromId: otherId, toId: req.user._id, read: false }, { read: true });
  res.json({ messages, pagination: pg.meta(total, messages.length) });
});
const sendMessage = wrap(async (req, res) => {
  const { toUserId, text } = req.body || {};
  if (!toUserId || !text) return res.status(400).json({ message: 'toUserId and text are required.' });
  const other = await User.findById(toUserId).catch(() => null);
  if (!other) return res.status(404).json({ message: 'User not found.' });
  // Only teacher <-> their enrolled student messaging is allowed.
  const teacherId = req.user.role === 'teacher' ? req.user._id : other._id;
  const studentId = req.user.role === 'student' ? req.user._id : other._id;
  if (req.user.role === other.role) return res.status(403).json({ message: 'Messages are only between a teacher and their students.' });
  const teacherCourses = await Course.find({ teacherId }).select('_id').lean();
  const linked = await Enrollment.findOne({ studentId, courseId: { $in: teacherCourses.map((c) => c._id) } });
  if (!linked) return res.status(403).json({ message: 'You can only message a teacher/student from your own courses.' });
  const message = await Message.create({ fromId: req.user._id, toId: other._id, text });
  await notify(other._id, 'message', `Message from ${req.user.name}`, text.slice(0, 80), other.role === 'teacher' ? '/teacher/messages' : '/student/messages');
  res.status(201).json({ message });
});

// ---------- routine & exams ----------
const myCourseIds = async (user) => {
  if (user.role === 'teacher') return (await Course.find({ teacherId: user._id }).select('_id').lean()).map((c) => c._id);
  return (await Enrollment.find({ studentId: user._id }).select('courseId').lean()).map((e) => e.courseId);
};
const listRoutine = wrap(async (req, res) => {
  const filter = { courseId: { $in: await myCourseIds(req.user) } };
  const pg = parsePagination(req);
  const total = await Routine.countDocuments(filter);
  const routine = await pg.apply(Routine.find(filter).populate('courseId', 'courseName courseCode'));
  res.json({ routine, pagination: pg.meta(total, routine.length) });
});
const createRoutine = wrap(async (req, res) => {
  const { courseId, day, startTime, endTime, room } = req.body || {};
  if (!day || !startTime || !endTime) return res.status(400).json({ message: 'day, startTime and endTime are required.' });
  const course = await ownCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const entry = await Routine.create({ courseId: course._id, teacherId: req.user._id, day, startTime, endTime, room });
  res.status(201).json({ entry });
});
const deleteRoutine = wrap(async (req, res) => {
  const entry = await Routine.findOne({ _id: req.params.id, teacherId: req.user._id });
  if (!entry) return res.status(404).json({ message: 'Routine entry not found.' });
  await entry.deleteOne();
  res.json({ message: 'Routine entry deleted.' });
});
const listExams = wrap(async (req, res) => {
  const filter = { courseId: { $in: await myCourseIds(req.user) } };
  const pg = parsePagination(req);
  const total = await Exam.countDocuments(filter);
  const exams = await pg.apply(Exam.find(filter).populate('courseId', 'courseName courseCode').sort({ date: 1 }));
  res.json({ exams, pagination: pg.meta(total, exams.length) });
});
const createExam = wrap(async (req, res) => {
  const { courseId, title, date, time, room } = req.body || {};
  if (!title || !date) return res.status(400).json({ message: 'Title and date are required.' });
  const course = await ownCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const exam = await Exam.create({ courseId: course._id, teacherId: req.user._id, title, date, time, room });
  await notifyCourseStudents(course._id, 'notice', `Exam scheduled: ${title}`, `${course.courseCode} · ${new Date(date).toLocaleDateString()} ${time || ''}`, '/student/routine');
  res.status(201).json({ exam });
});
const deleteExam = wrap(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, teacherId: req.user._id });
  if (!exam) return res.status(404).json({ message: 'Exam not found.' });
  await exam.deleteOne();
  res.json({ message: 'Exam deleted.' });
});

// ---------- to-do (manual + assignment deadlines) ----------
const listTodos = wrap(async (req, res) => {
  const todos = await Todo.find({ userId: req.user._id }).sort({ dueDate: 1, createdAt: -1 }).lean();
  let deadlines = [];
  if (req.user.role === 'student') {
    const courseIds = await myCourseIds(req.user);
    const assignments = await Assignment.find({ courseId: { $in: courseIds }, deadline: { $gte: new Date() } })
      .populate('courseId', 'courseCode').sort({ deadline: 1 }).lean();
    deadlines = assignments
      .filter((a) => !a.submissions.some((s) => String(s.studentId) === String(req.user._id)))
      .map((a) => ({ _id: `assignment-${a._id}`, title: `${a.courseId?.courseCode || ''} assignment: ${a.title}`, dueDate: a.deadline, done: false, auto: true }));
  }
  const { items, pagination } = paginateArray(req, [...deadlines, ...todos]);
  res.json({ todos: items, pagination });
});
const createTodo = wrap(async (req, res) => {
  const { title, dueDate } = req.body || {};
  if (!title) return res.status(400).json({ message: 'Title is required.' });
  const todo = await Todo.create({ userId: req.user._id, title, dueDate: dueDate || null });
  res.status(201).json({ todo });
});
const updateTodo = wrap(async (req, res) => {
  const todo = await Todo.findOne({ _id: req.params.id, userId: req.user._id });
  if (!todo) return res.status(404).json({ message: 'To-do not found.' });
  if (req.body.done !== undefined) todo.done = Boolean(req.body.done);
  if (req.body.title) todo.title = req.body.title;
  await todo.save();
  res.json({ todo });
});
const deleteTodo = wrap(async (req, res) => {
  const todo = await Todo.findOne({ _id: req.params.id, userId: req.user._id });
  if (!todo) return res.status(404).json({ message: 'To-do not found.' });
  await todo.deleteOne();
  res.json({ message: 'To-do deleted.' });
});

// ---------- course feedback ----------
const submitFeedback = wrap(async (req, res) => {
  const { courseId, rating, comment } = req.body || {};
  if (!Number.isFinite(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
  }
  const course = await accessibleCourse(req.user, courseId);
  if (!course) return noCourse(res);
  const feedback = await Feedback.findOneAndUpdate(
    { courseId: course._id, studentId: req.user._id },
    { rating: Number(rating), comment: comment || '' },
    { upsert: true, new: true, runValidators: true }
  );
  res.status(201).json({ message: 'Thanks for your feedback.', feedback });
});
const feedbackSummary = wrap(async (req, res) => {
  const course = await accessibleCourse(req.user, req.query.courseId);
  if (!course) return noCourse(res);
  if (req.user.role === 'student') {
    const mine = await Feedback.findOne({ courseId: course._id, studentId: req.user._id });
    return res.json({ myFeedback: mine });
  }
  const all = await Feedback.find({ courseId: course._id }).sort({ createdAt: -1 }).lean();
  const average = all.length ? Math.round((all.reduce((s, f) => s + f.rating, 0) / all.length) * 100) / 100 : 0;
  // Anonymous for the teacher: no student identity is returned.
  res.json({ average, count: all.length, comments: all.map((f) => ({ rating: f.rating, comment: f.comment, createdAt: f.createdAt })) });
});

module.exports = {
  accessibleCourse, ownCourse,
  listNotifications, readAllNotifications, readNotification,
  createLeave, listLeave, decideLeave,
  listNotices, createNotice, commentNotice, deleteNotice,
  listMaterials, createMaterial, deleteMaterial,
  listAssignments, createAssignment, submitAssignment, gradeAssignment,
  listQuizzes, createQuiz, attemptQuiz,
  listMarks, createMark,
  listForum, createForumPost, replyForum,
  messageContacts, listMessages, sendMessage,
  listRoutine, createRoutine, deleteRoutine,
  listExams, createExam, deleteExam,
  listTodos, createTodo, updateTodo, deleteTodo,
  submitFeedback, feedbackSummary,
};
