import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import StudentIdentity from '../components/StudentIdentity';
import { useLanguage } from '../context/LanguageContext';
import Pagination from '../components/Pagination';
import Loading from '../components/Loading';

const DAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
// Default 3-credit pattern: 2 periods one day + 1 period another day.
const emptyForm = () => ({
  courseName: '', courseCode: '', creditHours: 3,
  schedulePattern: [
    { day: 'Sunday', periods: 2, startTime: '' },
    { day: 'Tuesday', periods: 1, startTime: '' },
  ],
});

export default function TeacherCourses() {
  const { t } = useLanguage();
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [students, setStudents] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);

  const load = async (p = page) => {
    try {
      const { data } = await api.get(`/courses?page=${p}&limit=6`);
      setCourses(data.courses); setPagination(data.pagination);
    } catch (e) { setError(getErrorMessage(e)); } finally { setLoading(false); }
  };
  useEffect(() => { load(page); }, [page]);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const payload = {
        ...form,
        creditHours: Number(form.creditHours) || 3,
        schedulePattern: form.schedulePattern.map((e) => ({ ...e, periods: Number(e.periods) })),
      };
      if (editing) { await api.put(`/courses/${editing}`, payload); setMessage(t('Course updated.')); }
      else { await api.post('/courses', payload); setMessage(t('Course created.')); }
      setForm(emptyForm()); setEditing(null); load();
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const remove = async (course) => {
    if (!window.confirm(t('Delete {code} - {name}? Its attendance data will also be deleted.', { code: course.courseCode, name: course.courseName }))) return;
    try { await api.delete(`/courses/${course._id}`); setMessage(t('Course deleted.')); load(); }
    catch (err) { setError(getErrorMessage(err)); }
  };

  const copyJoinCode = async (course) => {
    try {
      await navigator.clipboard.writeText(course.joinCode || '');
      setMessage(t('Join code {code} copied. Share it with your students.', { code: course.joinCode }));
    } catch { setError(t('Could not copy. The join code is {code}.', { code: course.joinCode })); }
  };

  const regenerateJoinCode = async (course) => {
    if (!window.confirm(t('Generate a new join code for {code}? The old code will stop working.', { code: course.courseCode }))) return;
    setError(''); setMessage('');
    try {
      const { data } = await api.post(`/courses/${course._id}/join-code/regenerate`);
      setCourses((list) => list.map((c) => (c._id === course._id ? { ...c, joinCode: data.joinCode } : c)));
      setMessage(t('New join code: {code}. The old code no longer works.', { code: data.joinCode }));
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const viewStudents = async (course) => {
    try { setStudents({ course, list: (await api.get(`/courses/${course._id}/students`)).data.students }); }
    catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('My Courses')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>
      <form onSubmit={submit} className="card space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_180px_140px] sm:items-end">
          <div><label className="mb-1 block font-medium">{t('Course name')}</label>
            <input className="input" required placeholder="Data Structures" value={form.courseName} onChange={(e) => setForm({ ...form, courseName: e.target.value })} /></div>
          <div><label className="mb-1 block font-medium">{t('Course code')}</label>
            <input className="input" required placeholder="CSE-2101" value={form.courseCode} onChange={(e) => setForm({ ...form, courseCode: e.target.value })} /></div>
          <div><label className="mb-1 block font-medium">{t('Credit hours')}</label>
            <input className="input" type="number" min="1" max="6" value={form.creditHours} onChange={(e) => setForm({ ...form, creditHours: e.target.value })} /></div>
        </div>
        <div>
          <p className="font-medium">{t('Weekly class pattern')}</p>
          <p className="mb-2 text-sm text-slate-500">{t('e.g. Sunday 2 periods + Tuesday 1 period = 3 periods/week for a 3-credit course.')}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {form.schedulePattern.map((entry, i) => (
              <div key={i} className="grid grid-cols-[1fr_110px_130px] items-end gap-2 rounded-xl bg-blue-50 p-3">
                <div><label className="mb-1 block text-sm font-medium">{t(i === 0 ? 'Class day 1' : 'Class day 2')}</label>
                  <select className="input" value={entry.day} onChange={(e) => setForm({ ...form, schedulePattern: form.schedulePattern.map((x, j) => (j === i ? { ...x, day: e.target.value } : x)) })}>
                    {DAYS.map((d) => <option key={d} value={d}>{t(d)}</option>)}
                  </select></div>
                <div><label className="mb-1 block text-sm font-medium">{t('Periods that day')}</label>
                  <select className="input" value={entry.periods} onChange={(e) => setForm({ ...form, schedulePattern: form.schedulePattern.map((x, j) => (j === i ? { ...x, periods: Number(e.target.value) } : x)) })}>
                    {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select></div>
                <div><label className="mb-1 block text-sm font-medium">{t('Start time (optional)')}</label>
                  <input className="input" type="time" value={entry.startTime || ''} onChange={(e) => setForm({ ...form, schedulePattern: form.schedulePattern.map((x, j) => (j === i ? { ...x, startTime: e.target.value } : x)) })} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary">{editing ? t('Update') : t('Create Course')}</button>
          {editing && <button type="button" className="btn-outline" onClick={() => { setEditing(null); setForm(emptyForm()); }}>{t('Cancel')}</button>}
        </div>
      </form>

      <div className="card overflow-x-auto">
        {loading ? <Loading /> : courses.length === 0
          ? <div className="empty-state">📚 {t('No courses yet.')}</div>
          : <table className="w-full min-w-[860px] text-left text-sm">
              <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Course')}</th><th>{t('Code')}</th><th>{t('Credit hours')}</th><th>{t('Weekly class pattern')}</th><th>{t('Join code')}</th><th>{t('Students')}</th><th>{t('Sessions')}</th><th>{t('Actions')}</th></tr></thead>
              <tbody>{courses.map((c) => (
                <tr key={c._id} className="border-b last:border-0">
                  <td className="py-3 font-medium">{c.courseName}</td><td>{c.courseCode}</td>
                  <td>{c.creditHours || 3}</td>
                  <td className="text-slate-600">{(c.schedulePattern || []).map((e) => t('{day}: {count} period(s)', { day: t(e.day), count: e.periods })).join(' · ') || t('{count} periods/week', { count: c.expectedPeriodsPerWeek || c.creditHours || 3 })}</td>
                  <td>
                    <span className="font-mono font-bold tracking-widest text-teal-700">{c.joinCode || '—'}</span>
                    <span className="mt-1 flex gap-1">
                      <button type="button" className="btn-outline px-2 py-1 text-xs" onClick={() => copyJoinCode(c)}>{t('Copy')}</button>
                      <button type="button" className="btn-outline px-2 py-1 text-xs" onClick={() => regenerateJoinCode(c)}>{t('New code')}</button>
                    </span>
                  </td>
                  <td>{c.enrolledCount}</td><td>{c.sessionCount}</td>
                  <td><div className="flex flex-wrap gap-2 py-2">
                    <button className="btn-outline px-3 py-1.5 text-sm" onClick={() => viewStudents(c)}>{t('Students')}</button>
                    <button className="btn-outline px-3 py-1.5 text-sm" onClick={() => { setEditing(c._id); setForm({ courseName: c.courseName, courseCode: c.courseCode, creditHours: c.creditHours || 3, schedulePattern: (c.schedulePattern && c.schedulePattern.length ? c.schedulePattern : emptyForm().schedulePattern) }); }}>{t('Edit')}</button>
                    <button className="btn-danger" onClick={() => remove(c)}>{t('Delete')}</button>
                  </div></td>
                </tr>))}
              </tbody>
            </table>}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {students && (
        <div className="card">
          <h3 className="mb-3 text-xl font-bold">{t('Enrolled students — {code}', { code: students.course.courseCode })}</h3>
          {students.list.length === 0 ? <p className="text-slate-500">{t('No student has enrolled yet.')}</p>
            : <ul className="divide-y">{students.list.map(({ enrollmentId, student, enrolledAt }) => (
                <li key={enrollmentId} className="flex flex-wrap justify-between gap-2 py-3">
                  <StudentIdentity student={student} />
                  <span className="text-sm text-slate-500">{new Date(enrolledAt).toLocaleDateString()}</span>
                </li>))}
              </ul>}
        </div>
      )}
    </div>
  );
}
