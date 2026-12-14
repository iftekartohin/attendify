import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';
import Alert from '../components/Alert';
import Loading from '../components/Loading';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import RoleBadge from '../components/RoleBadge';

export default function TeacherDashboard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/reports/teacher/overview').then(({ data }) => setData(data)).catch((e) => setError(getErrorMessage(e)));
  }, []);

  return (
    <div className="space-y-6">
      <div className="hero flex flex-wrap items-center justify-between gap-4">
        <div>
          <RoleBadge role={user?.role} />
          <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">{t('Welcome, {name} 👋', { name: user?.name || t('Teacher') })}</h2>
          <p className="mt-1 text-sm font-semibold text-amber-200">{t('Teacher Dashboard')} · {t('Teacher ID')}: {user?.teacherId || '—'} · {user?.email}</p>
          <p className="mt-1 text-teal-100">{t('Your courses, students and attendance sessions — all at a glance.')}</p>
        </div>
        <Link to="/teacher/session" className="rounded-xl bg-amber-400 px-5 py-3 font-bold text-teal-950 shadow-lg shadow-amber-500/30 transition hover:bg-amber-300 active:scale-[.98]">{t('📷 Start QR Session')}</Link>
      </div>
      <Alert>{error}</Alert>
      {!data && !error && <Loading label={t('⏳ Loading your dashboard…')} />}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon="📚" label={t('Total courses')} value={data.totalCourses} />
            <StatCard icon="🧑‍🎓" label={t('Enrolled students')} value={data.totalEnrolled} hint={t('Across your courses')} />
            <StatCard icon="🗓️" label={t('Attendance sessions')} value={data.totalSessions} />
            <StatCard icon="🟢" label={t('Active sessions')} value={data.activeSessions} />
          </div>
          <div className="card overflow-x-auto">
            <h3 className="mb-4 text-xl font-bold">{t('Course-wise summary')}</h3>
            {data.courseReports.length === 0
              ? <div className="empty-state">{t('📚 No course yet.')} <Link className="font-semibold text-blue-700" to="/teacher/courses">{t('Create your first course')}</Link>.</div>
              : <table className="w-full min-w-[520px] text-left text-sm">
                  <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Course')}</th><th>{t('Code')}</th><th>{t('Students')}</th><th>{t('Sessions')}</th></tr></thead>
                  <tbody>{data.courseReports.map((c) => (
                    <tr key={c.courseId} className="border-b last:border-0">
                      <td className="py-3 font-medium">{c.courseName}</td><td>{c.courseCode}</td><td>{c.enrolled}</td><td>{c.sessions}</td>
                    </tr>))}
                  </tbody>
                </table>}
          </div>
        </>
      )}
    </div>
  );
}
