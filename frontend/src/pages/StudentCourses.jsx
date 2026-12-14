import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';
import Pagination from '../components/Pagination';

export default function StudentCourses() {
  const { t } = useLanguage();
  const [courses, setCourses] = useState([]);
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

  const enroll = async (course) => {
    setError(''); setMessage('');
    try { await api.post(`/enrollments/${course._id}`); setMessage(t('Enrolled in {code}.', { code: course.courseCode })); load(); }
    catch (e) { setError(getErrorMessage(e)); }
  };

  const enrolled = courses.filter((c) => c.enrolled);
  const available = courses.filter((c) => !c.enrolled);

  const renderList = (list, action) => (
    list.length === 0 ? <p className="text-slate-500">{t('Nothing here yet.')}</p>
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
      {loading ? <p className="text-blue-700">{t('Loading...')}</p> : (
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
