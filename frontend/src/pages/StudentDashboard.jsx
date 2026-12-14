import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import api, { getErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';
import Alert from '../components/Alert';
import Loading from '../components/Loading';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import RoleBadge from '../components/RoleBadge';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function StudentDashboard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/reports/student/overview').then(({ data }) => setData(data)).catch((e) => setError(getErrorMessage(e)));
  }, []);

  return (
    <div className="space-y-6">
      <div className="hero flex flex-wrap items-center justify-between gap-4">
        <div>
          <RoleBadge role={user?.role} />
          <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">{t('Welcome, {name} 👋', { name: user?.name || t('Student') })}</h2>
          <p className="mt-1 text-sm font-semibold text-amber-200">{t('Student Dashboard')} · {t('Student ID')}: {user?.studentId || '—'} · {user?.email}</p>
          <p className="mt-1 text-teal-100">{t('Your courses and personal attendance — mark present with one scan.')}</p>
        </div>
        <Link to="/student/scan" className="rounded-xl bg-amber-400 px-5 py-3 font-bold text-teal-950 shadow-lg shadow-amber-500/30 transition hover:bg-amber-300 active:scale-[.98]">{t('📷 Scan QR Code')}</Link>
      </div>
      <Alert>{error}</Alert>
      {!data && !error && <Loading label={t('⏳ Loading your dashboard…')} />}
      {data && (
        <>
          {data.lowAttendance && <Alert type="warning">{t('Warning: your overall attendance is {percentage}%, below 75%. Please attend classes regularly.', { percentage: data.percentage })}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard icon="📚" label={t('Enrolled courses')} value={data.totalCourses} />
            <StatCard icon="🗓️" label={t('Total periods')} value={data.totalPeriods} />
            <StatCard icon="✅" label={t('Present periods')} value={data.presentPeriods} />
            <StatCard icon="❌" label={t('Absent')} value={data.absentPeriods} />
            <StatCard icon="📊" label="Attendance" value={`${data.percentage}%`} />
          </div>
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <div className="card">
              <h3 className="mb-4 text-xl font-bold">{t('Present vs Absent')}</h3>
              {data.totalClasses === 0 ? <p className="text-slate-500">{t('No class session yet.')}</p>
                : <Doughnut data={{ labels: [t('Present'), t('Absent')], datasets: [{ data: [data.presentPeriods, data.absentPeriods], backgroundColor: ['#0f766e', '#e7e0d4'] }] }} />}
            </div>
            <div className="card overflow-x-auto">
              <h3 className="mb-4 text-xl font-bold">{t('Course-wise attendance')}</h3>
              {data.courses.length === 0
                ? <p className="text-slate-500">{t('You have not enrolled in any course.')} <Link className="font-semibold text-blue-700" to="/student/courses">{t('Browse courses')}</Link>.</p>
                : <table className="w-full min-w-[560px] text-left text-sm">
                    <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Course')}</th><th>{t('Total periods')}</th><th>{t('Present periods')}</th><th>{t('Absent')}</th><th>{t('Percentage')}</th></tr></thead>
                    <tbody>{data.courses.map(({ course, totalPeriods, presentPeriods, absentPeriods, percentage, lowAttendance }) => (
                      <tr key={course._id} className="border-b last:border-0">
                        <td className="py-3 font-medium">{course.courseCode} — {course.courseName}</td>
                        <td>{totalPeriods}</td><td>{presentPeriods}</td><td>{absentPeriods}</td>
                        <td className={lowAttendance ? 'font-bold text-red-600' : 'font-bold text-blue-800'}>{percentage}%{lowAttendance ? ' ⚠' : ''}</td>
                      </tr>))}
                    </tbody>
                  </table>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
