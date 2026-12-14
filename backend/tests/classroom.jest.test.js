const {
  api, auth, connectTestDb, disconnectTestDb, seedBasics,
} = require('./helpers/testDb');

let seed;
let courseId;
let teacher;
let student;
beforeAll(async () => {
  await connectTestDb();
  seed = await seedBasics();
  courseId = String(seed.course._id);
  teacher = auth(seed.teacher.token);
  student = auth(seed.student.token);
});
afterAll(disconnectTestDb);

describe('notifications + leave', () => {
  test('leave flow: apply, list both sides, approve, notify', async () => {
    expect((await api.post('/api/leave').set(student)
      .send({ courseId, fromDate: '2026-12-20' })).status).toBe(400);
    expect((await api.post('/api/leave').set(auth(seed.student2.token))
      .send({
        courseId, fromDate: '2026-12-20', toDate: '2026-12-21', reason: 'x',
      })).status).toBe(404); // not enrolled

    const applied = await api.post('/api/leave').set(student)
      .send({
        courseId, fromDate: '2026-12-20', toDate: '2026-12-21', reason: 'Family program',
      });
    expect(applied.status).toBe(201);
    const leaveId = applied.body.leave._id;

    const teacherList = await api.get('/api/leave').set(teacher);
    expect(teacherList.body.leaves).toHaveLength(1);
    const studentList = await api.get('/api/leave').set(student);
    expect(studentList.body.leaves).toHaveLength(1);
    expect(studentList.body.pagination.total).toBe(1);

    expect((await api.patch(`/api/leave/${leaveId}`).set(teacher)
      .send({ status: 'maybe' })).status).toBe(400);
    expect((await api.patch(`/api/leave/${leaveId}`).set(auth(seed.otherTeacher.token))
      .send({ status: 'approved' })).status).toBe(404);
    const decided = await api.patch(`/api/leave/${leaveId}`).set(teacher)
      .send({ status: 'approved', teacherNote: 'OK' });
    expect(decided.status).toBe(200);
    expect(decided.body.leave.status).toBe('approved');
  });

  test('notifications list, unread count, mark read / read-all', async () => {
    const list = await api.get('/api/notifications').set(student);
    expect(list.status).toBe(200);
    expect(list.body.unread).toBeGreaterThan(0);
    expect(list.body.pagination.total).toBe(list.body.notifications.length);

    const first = list.body.notifications[0];
    expect((await api.patch(`/api/notifications/${first._id}/read`).set(student)).status).toBe(200);
    expect((await api.patch('/api/notifications/read-all').set(student)).status).toBe(200);
    const after = await api.get('/api/notifications').set(student);
    expect(after.body.unread).toBe(0);
  });
});

describe('notices, materials, assignments, quiz, marks, forum, feedback', () => {
  test('notice create/comment/delete with access control', async () => {
    expect((await api.post('/api/notices').set(teacher).send({ courseId })).status).toBe(400);
    expect((await api.post('/api/notices').set(student)
      .send({ courseId, title: 'Student notice' })).status).toBe(403);
    const created = await api.post('/api/notices').set(teacher)
      .send({ courseId, title: 'CT-2 next week', body: 'Chapters 4-6' });
    expect(created.status).toBe(201);
    const noticeId = created.body.notice._id;

    const list = await api.get(`/api/notices?courseId=${courseId}`).set(student);
    expect(list.body.notices).toHaveLength(1);
    expect((await api.get(`/api/notices?courseId=${courseId}`)
      .set(auth(seed.student2.token))).status).toBe(404);

    expect((await api.post(`/api/notices/${noticeId}/comments`).set(student)
      .send({})).status).toBe(400);
    const commented = await api.post(`/api/notices/${noticeId}/comments`).set(student)
      .send({ text: 'Sir, syllabus?' });
    expect(commented.body.notice.comments).toHaveLength(1);
    expect((await api.post('/api/notices/64b64c2f4f1a2b3c4d5e6f70/comments').set(student)
      .send({ text: 'hi' })).status).toBe(404);

    expect((await api.delete(`/api/notices/${noticeId}`)
      .set(auth(seed.otherTeacher.token))).status).toBe(404);
    expect((await api.delete(`/api/notices/${noticeId}`).set(teacher)).status).toBe(200);
  });

  test('materials create/list/delete', async () => {
    expect((await api.post('/api/materials').set(teacher).send({ courseId })).status).toBe(400);
    const created = await api.post('/api/materials').set(teacher)
      .send({ courseId, title: 'Lecture 5 slides', link: 'https://example.com/s.pdf' });
    expect(created.status).toBe(201);
    const list = await api.get(`/api/materials?courseId=${courseId}`).set(student);
    expect(list.body.materials).toHaveLength(1);
    expect((await api.delete(`/api/materials/${created.body.material._id}`).set(teacher)).status).toBe(200);
    expect((await api.delete(`/api/materials/${created.body.material._id}`).set(teacher)).status).toBe(404);
  });

  test('assignment create/submit/resubmit/grade; students see only own submission', async () => {
    expect((await api.post('/api/assignments').set(teacher).send({ courseId, title: 'A1' })).status).toBe(400);
    const created = await api.post('/api/assignments').set(teacher)
      .send({
        courseId, title: 'Assignment 1', deadline: new Date(Date.now() + 86400000).toISOString(), totalMarks: 10,
      });
    expect(created.status).toBe(201);
    const id = created.body.assignment._id;

    expect((await api.post(`/api/assignments/${id}/submit`).set(student).send({})).status).toBe(400);
    expect((await api.post(`/api/assignments/${id}/submit`).set(student)
      .send({ text: 'My answer' })).status).toBe(201);
    expect((await api.post(`/api/assignments/${id}/submit`).set(student)
      .send({ text: 'Updated answer' })).status).toBe(201); // resubmit replaces

    const studentId = String(seed.student.user._id);
    expect((await api.patch(`/api/assignments/${id}/grade`).set(teacher)
      .send({ studentId, marks: 'abc' })).status).toBe(400);
    expect((await api.patch(`/api/assignments/${id}/grade`).set(teacher)
      .send({ studentId: String(seed.student2.user._id), marks: 5 })).status).toBe(404);
    const graded = await api.patch(`/api/assignments/${id}/grade`).set(teacher)
      .send({ studentId, marks: 9, feedback: 'Good' });
    expect(graded.status).toBe(200);

    const studentView = await api.get(`/api/assignments?courseId=${courseId}`).set(student);
    expect(studentView.body.assignments[0].submissions).toHaveLength(1);
    expect(studentView.body.assignments[0].submissions[0].marks).toBe(9);
    const teacherView = await api.get(`/api/assignments?courseId=${courseId}`).set(teacher);
    expect(teacherView.body.assignments[0].submissions[0].student.email).toBe('s1@test.com');
  });

  test('quiz create/attempt once, answers hidden from students', async () => {
    expect((await api.post('/api/quizzes').set(teacher)
      .send({ courseId, title: 'Q', questions: [] })).status).toBe(400);
    expect((await api.post('/api/quizzes').set(teacher)
      .send({
        courseId, title: 'Q', questions: [{ question: 'x?', options: ['a'], correctIndex: 5 }],
      })).status).toBe(400);

    const created = await api.post('/api/quizzes').set(teacher)
      .send({
        courseId,
        title: 'Quiz 1',
        questions: [
          { question: '2+2?', options: ['3', '4'], correctIndex: 1 },
          { question: 'Stack is?', options: ['FIFO', 'LIFO'], correctIndex: 1 },
        ],
      });
    expect(created.status).toBe(201);
    const id = created.body.quiz._id;

    const studentView = await api.get(`/api/quizzes?courseId=${courseId}`).set(student);
    expect(studentView.body.quizzes[0].questions[0].correctIndex).toBeUndefined();
    expect(studentView.body.quizzes[0].myAttempt).toBeNull();

    const attempt = await api.post(`/api/quizzes/${id}/attempt`).set(student)
      .send({ answers: [1, 0] });
    expect(attempt.status).toBe(201);
    expect(attempt.body.score).toBe(1);
    expect((await api.post(`/api/quizzes/${id}/attempt`).set(student)
      .send({ answers: [1, 1] })).status).toBe(409);

    const teacherView = await api.get(`/api/quizzes?courseId=${courseId}`).set(teacher);
    expect(teacherView.body.quizzes[0].attempts[0].student.email).toBe('s1@test.com');
    const afterView = await api.get(`/api/quizzes?courseId=${courseId}`).set(student);
    expect(afterView.body.quizzes[0].myAttempt.score).toBe(1);
  });

  test('marks publish/list with validation', async () => {
    const studentId = String(seed.student.user._id);
    expect((await api.post('/api/marks').set(teacher)
      .send({ courseId, studentId, title: 'CT-1' })).status).toBe(400);
    expect((await api.post('/api/marks').set(teacher)
      .send({
        courseId, studentId, title: 'CT-1', obtained: 25, total: 20,
      })).status).toBe(400);
    expect((await api.post('/api/marks').set(teacher)
      .send({
        courseId, studentId: String(seed.student2.user._id), title: 'CT-1', obtained: 10, total: 20,
      })).status).toBe(400); // not enrolled

    const created = await api.post('/api/marks').set(teacher)
      .send({
        courseId, studentId, type: 'CT', title: 'CT-1', obtained: 18, total: 20,
      });
    expect(created.status).toBe(201);
    const studentMarks = await api.get(`/api/marks?courseId=${courseId}`).set(student);
    expect(studentMarks.body.marks).toHaveLength(1);
    const teacherMarks = await api.get(`/api/marks?courseId=${courseId}`).set(teacher);
    expect(teacherMarks.body.marks).toHaveLength(1);
  });

  test('forum post + reply + notification', async () => {
    expect((await api.post('/api/forum').set(student).send({ courseId })).status).toBe(400);
    const created = await api.post('/api/forum').set(student)
      .send({ courseId, title: 'AVL rotation confusion', body: 'Please explain' });
    expect(created.status).toBe(201);
    const id = created.body.post._id;
    expect((await api.post(`/api/forum/${id}/replies`).set(teacher).send({})).status).toBe(400);
    const replied = await api.post(`/api/forum/${id}/replies`).set(teacher)
      .send({ text: 'See lecture 6' });
    expect(replied.body.post.replies).toHaveLength(1);
    const list = await api.get(`/api/forum?courseId=${courseId}`).set(student);
    expect(list.body.posts).toHaveLength(1);
  });

  test('anonymous feedback: student submits, teacher sees summary without identity', async () => {
    expect((await api.post('/api/feedback').set(student)
      .send({ courseId, rating: 9 })).status).toBe(400);
    const submitted = await api.post('/api/feedback').set(student)
      .send({ courseId, rating: 5, comment: 'Great class' });
    expect(submitted.status).toBe(201);

    const mine = await api.get(`/api/feedback?courseId=${courseId}`).set(student);
    expect(mine.body.myFeedback.rating).toBe(5);
    const summary = await api.get(`/api/feedback?courseId=${courseId}`).set(teacher);
    expect(summary.body.average).toBe(5);
    expect(summary.body.count).toBe(1);
    expect(JSON.stringify(summary.body)).not.toContain('s1@test.com');
  });
});

describe('messages, routine, exams, todos', () => {
  test('teacher-student messaging rules', async () => {
    const studentId = String(seed.student.user._id);
    const teacherId = String(seed.teacher.user._id);
    expect((await api.post('/api/messages').set(teacher).send({ toUserId: studentId })).status).toBe(400);
    expect((await api.post('/api/messages').set(teacher)
      .send({ toUserId: '64b64c2f4f1a2b3c4d5e6f70', text: 'hi' })).status).toBe(404);
    // student -> student is not allowed
    expect((await api.post('/api/messages').set(student)
      .send({ toUserId: String(seed.student2.user._id), text: 'hi' })).status).toBe(403);
    // teacher -> non-enrolled student is not allowed
    expect((await api.post('/api/messages').set(teacher)
      .send({ toUserId: String(seed.student2.user._id), text: 'hi' })).status).toBe(403);

    const sent = await api.post('/api/messages').set(teacher)
      .send({ toUserId: studentId, text: 'Class at 10 tomorrow' });
    expect(sent.status).toBe(201);

    const studentContacts = await api.get('/api/messages/contacts').set(student);
    expect(studentContacts.body.contacts.map((c) => c.email)).toContain('teacher@test.com');
    const teacherContacts = await api.get('/api/messages/contacts').set(teacher);
    expect(teacherContacts.body.contacts.map((c) => c.email)).toContain('s1@test.com');

    const thread = await api.get(`/api/messages/${teacherId}`).set(student);
    expect(thread.body.messages).toHaveLength(1);
    expect(thread.body.pagination.total).toBe(1);
  });

  test('routine + exams create/list/delete', async () => {
    expect((await api.post('/api/routine').set(teacher).send({ courseId, day: 'Sunday' })).status).toBe(400);
    const routine = await api.post('/api/routine').set(teacher)
      .send({
        courseId, day: 'Sunday', startTime: '10:00', endTime: '11:30', room: '402',
      });
    expect(routine.status).toBe(201);
    expect((await api.post('/api/routine').set(student)
      .send({
        courseId, day: 'Monday', startTime: '10:00', endTime: '11:00',
      })).status).toBe(403);

    const studentRoutine = await api.get('/api/routine').set(student);
    expect(studentRoutine.body.routine).toHaveLength(1);

    expect((await api.post('/api/exams').set(teacher).send({ courseId, title: 'Mid' })).status).toBe(400);
    const exam = await api.post('/api/exams').set(teacher)
      .send({
        courseId, title: 'Midterm', date: '2026-12-28', time: '10:00 AM', room: 'Hall A',
      });
    expect(exam.status).toBe(201);
    const exams = await api.get('/api/exams').set(student);
    expect(exams.body.exams).toHaveLength(1);

    expect((await api.delete(`/api/routine/${routine.body.entry._id}`).set(teacher)).status).toBe(200);
    expect((await api.delete(`/api/routine/${routine.body.entry._id}`).set(teacher)).status).toBe(404);
    expect((await api.delete(`/api/exams/${exam.body.exam._id}`).set(teacher)).status).toBe(200);
    expect((await api.delete(`/api/exams/${exam.body.exam._id}`).set(teacher)).status).toBe(404);
  });

  test('todos CRUD + assignment deadlines merged for students', async () => {
    expect((await api.post('/api/todos').set(student).send({})).status).toBe(400);
    const created = await api.post('/api/todos').set(student)
      .send({ title: 'Revise BST', dueDate: '2026-12-25' });
    expect(created.status).toBe(201);
    const id = created.body.todo._id;

    const list = await api.get('/api/todos').set(student);
    expect(list.body.todos.some((t) => t.title === 'Revise BST')).toBe(true);
    expect(list.body.pagination.total).toBe(list.body.todos.length);

    const updated = await api.patch(`/api/todos/${id}`).set(student).send({ done: true });
    expect(updated.body.todo.done).toBe(true);
    expect((await api.patch(`/api/todos/${id}`).set(teacher).send({ done: false })).status).toBe(404);
    expect((await api.delete(`/api/todos/${id}`).set(student)).status).toBe(200);
    expect((await api.delete(`/api/todos/${id}`).set(student)).status).toBe(404);
  });
});
