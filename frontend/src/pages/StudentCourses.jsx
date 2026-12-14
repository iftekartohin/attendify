import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';
import Pagination from '../components/Pagination';
import Loading from '../components/Loading';

export default function StudentCourses() {
  const { t } = useLanguage();
  const [courses, setCourses] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [joinCode, setJoinCode] = useState('');

  const load = async (p = page) => {
    try {
      const { data } = await api.get(`/courses?page=${p}&limit=6`);
      setCourses(data.courses); setPagination(data.pagination);
    } catch (e) { setError(getErrorMessage(e)); } finally { setLoading(false); }
  };
  useEffect(() => { load(page); }, [page]);

  const enroll = async (course) => {
    setError(''); setMessage('');
    try { await api.post(`/enrollments/${course._id}`); setMessage(t('Enrolled in {code}.', { code: course.courseCode })); load(); }
    catch (e) { setError(getErrorMessage(e)); }
  };

  const joinWithCode = async (e) => {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const { data } = await api.post('/enrollments/join', { code: joinCode.trim() });
      setJoinCode('');
      setMessage(t('Joined {code} — {name} by {teacher}.', {
        code: data.course.courseCode, name: data.course.courseName, teacher: data.course.teacherName,
      }));
      load();
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const enrolled = courses.filter((c) => c.enrolled);
  const available = courses.filter((c) => !c.enrolled);

  const renderList = (list, action) => (
    list.length === 0 ? <div className="empty-state">📚 {t('Nothing here yet.')}</div>
      : <div className="grid gap-4 sm:grid-cols-2">
          {list.map((c) => (
            <div key={c._id} className="rounded-xl border border-slate-200 p-4">
              <p className="font-bold text-blue-900">{c.courseCode}</p>
              <p className="font-medium">{c.courseName}</p>
              <p className="text-sm text-slate-500">{t('Teacher:')} {c.teacherId?.name || '—'}</p>
              <p className="mb-3 text-sm text-slate-500">
                {c.creditHours || 3} {t('credits')} · {(c.schedulePattern || []).map((e) => t('{day}: {count} period(s)', { day: t(e.day), count: e.periods })).join(' · ') || t('{count} periods/week', { count: c.expectedPeriodsPerWeek || 3 })}
              </p>
              {action(c)}
            </div>
          ))}
        </div>
  );

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Courses')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>
      <form className="card flex flex-wrap items-end gap-3" onSubmit={joinWithCode}>
        <label className="block flex-1 text-sm font-medium" style={{ minWidth: 220 }}>
          {t('Join course with code')}
          <input className="input mt-1 font-mono uppercase tracking-widest" placeholder="ABC234" maxLength={12}
            value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} required />
        </label>
        <button className="btn-primary">{t('Join course')}</button>
        <p className="w-full text-sm text-slate-500">{t('Ask your teacher for the 6-character join code of the course.')}</p>
      </form>
      {loading ? <Loading /> : (
        <>
          <section className="card">
            <h3 className="mb-4 text-xl font-bold">{t('My enrolled courses')}</h3>
            {renderList(enrolled, () => <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">{t('Enrolled')}</span>)}
          </section>
          <section className="card">
            <h3 className="mb-4 text-xl font-bold">{t('Available courses')}</h3>
            {renderList(available, (c) => <button className="btn-primary" onClick={() => enroll(c)}>{t('Enroll')}</button>)}
          </section>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
