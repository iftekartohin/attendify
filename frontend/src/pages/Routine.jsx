import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import useCourses from '../services/useCourses';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';

const DAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export default function Routine() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const { courses, courseId, setCourseId } = useCourses();
  const [routine, setRoutine] = useState([]);
  const [exams, setExams] = useState([]);
  const [todos, setTodos] = useState([]);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(async () => {
    try {
      const [r, e, t] = await Promise.all([api.get('/routine'), api.get('/exams'), api.get('/todos')]);
      setRoutine(r.data.routine); setExams(e.data.exams); setTodos(t.data.todos);
    } catch (err) { setError(getErrorMessage(err)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, msg) => {
    setError(''); setMessage('');
    try { await fn(); if (msg) setMessage(msg); setForm({}); await load(); }
    catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Routine, Exams & To-Do')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>

      {isTeacher && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/routine', { courseId, day: form.day || t('Sunday'), startTime: form.startTime, endTime: form.endTime, room: form.room }), t('Routine entry added.')); }}>
            <h3 className="text-lg font-bold">{t('Add class routine')}</h3>
            <select className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)} required>
              <option value="">{t('-- Select course --')}</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>)}
            </select>
            <select className="input" value={form.day || t('Sunday')} onChange={(e) => set('day', e.target.value)}>
              {DAYS.map((d) => <option key={d} value={d}>{t(d)}</option>)}
            </select>
            <div className="flex gap-2">
              <input className="input" type="time" required value={form.startTime || ''} onChange={(e) => set('startTime', e.target.value)} />
              <input className="input" type="time" required value={form.endTime || ''} onChange={(e) => set('endTime', e.target.value)} />
            </div>
            <input className="input" placeholder={t('Room (e.g. 402)')} value={form.room || ''} onChange={(e) => set('room', e.target.value)} />
            <button className="btn-primary">{t('Add Routine')}</button>
          </form>

          <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/exams', { courseId, title: form.examTitle, date: form.examDate, time: form.examTime, room: form.examRoom }), t('Exam scheduled. Students notified.')); }}>
            <h3 className="text-lg font-bold">{t('Add exam schedule')}</h3>
            <input className="input" placeholder={t('Exam title (e.g. Midterm)')} required value={form.examTitle || ''} onChange={(e) => set('examTitle', e.target.value)} />
            <div className="flex gap-2">
              <input className="input" type="date" required value={form.examDate || ''} onChange={(e) => set('examDate', e.target.value)} />
              <input className="input" placeholder={t('Time (e.g. 10:00 AM)')} value={form.examTime || ''} onChange={(e) => set('examTime', e.target.value)} />
            </div>
            <input className="input" placeholder={t('Room / hall')} value={form.examRoom || ''} onChange={(e) => set('examRoom', e.target.value)} />
            <button className="btn-primary">{t('Add Exam')}</button>
          </form>
        </div>
      )}

      <div className="card">
        <h3 className="mb-3 text-xl font-bold">{t('Course period pattern')}</h3>
        {courses.length === 0 ? <p className="text-slate-500">{t('No course yet. Create/enroll in a course first.')}</p>
          : courses.map((c) => (
            <div key={c._id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0">
              <span className="font-medium">{c.courseCode} — {c.courseName}</span>
              <span className="text-sm text-slate-600">
                {c.creditHours || 3} {t('credits')} · {(c.schedulePattern || []).length
                  ? c.schedulePattern.map((e) => `${t('{day}: {count} period(s)', { day: t(e.day), count: e.periods })}${e.startTime ? ` (${e.startTime})` : ''}`).join(' · ')
                  : t('No weekly pattern set — set it from My Courses (teacher).')}
                {' · '}{t('{count} periods/week', { count: c.expectedPeriodsPerWeek || c.creditHours || 3 })}
              </span>
            </div>
          ))}
      </div>

      <div className="card overflow-x-auto">
        <h3 className="mb-4 text-xl font-bold">{t('Weekly class routine')}</h3>
        {routine.length === 0 ? <p className="text-slate-500">{t('No routine yet.')}</p> : (
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Day')}</th><th>{t('Course')}</th><th>{t('Time')}</th><th>{t('Room')}</th>{isTeacher && <th />}</tr></thead>
            <tbody>
              {DAYS.flatMap((day) => routine.filter((r) => r.day === day).map((r) => (
                <tr key={r._id} className="border-b last:border-0">
                  <td className="py-2 font-medium">{t(r.day)}</td>
                  <td>{r.courseId?.courseCode} — {r.courseId?.courseName}</td>
                  <td>{r.startTime} – {r.endTime}</td>
                  <td>{r.room || '-'}</td>
                  {isTeacher && <td><button className="btn-danger" onClick={() => act(() => api.delete(`/routine/${r._id}`), t('Deleted.'))}>{t('Delete')}</button></td>}
                </tr>
              )))}
            </tbody>
          </table>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-3 text-xl font-bold">{t('Exam schedule')}</h3>
          {exams.length === 0 ? <p className="text-slate-500">{t('No exams scheduled.')}</p> : exams.map((e) => (
            <div key={e._id} className="flex items-center justify-between border-b py-2 last:border-0">
              <div>
                <p className="font-medium">{e.courseId?.courseCode} — {e.title}</p>
                <p className="text-sm text-slate-500">{new Date(e.date).toLocaleDateString()} {e.time} {e.room && `· Room ${e.room}`}</p>
              </div>
              {isTeacher && <button className="btn-danger" onClick={() => act(() => api.delete(`/exams/${e._id}`), t('Deleted.'))}>{t('Delete')}</button>}
            </div>
          ))}
        </div>

        <div className="card space-y-3">
          <h3 className="text-xl font-bold">{t('To-do & deadlines')}</h3>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/todos', { title: form.todoTitle, dueDate: form.todoDate || undefined }), t('To-do added.')); }}>
            <input className="input" placeholder={t('New to-do...')} required value={form.todoTitle || ''} onChange={(e) => set('todoTitle', e.target.value)} />
            <input className="input w-40" type="date" value={form.todoDate || ''} onChange={(e) => set('todoDate', e.target.value)} />
            <button className="btn-primary shrink-0">{t('Add')}</button>
          </form>
          {todos.length === 0 ? <p className="text-slate-500">{t('Nothing to do. 🎉')}</p> : todos.map((todo) => (
            <div key={todo._id} className="flex items-center gap-2 border-b py-2 last:border-0">
              {!todo.auto && (
                <input type="checkbox" checked={todo.done} onChange={(e) => act(() => api.patch(`/todos/${todo._id}`, { done: e.target.checked }))} />
              )}
              <span className={`flex-1 ${todo.done ? 'text-slate-400 line-through' : ''}`}>
                {todo.auto && '⏰ '}{todo.title}
                {todo.dueDate && <span className="text-sm text-slate-500"> {t('· due')} {new Date(todo.dueDate).toLocaleDateString()}</span>}
              </span>
              {!todo.auto && <button className="btn-danger" onClick={() => act(() => api.delete(`/todos/${todo._id}`), t('Deleted.'))}>{t('Delete')}</button>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
