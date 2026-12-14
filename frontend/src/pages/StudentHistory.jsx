import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';
import Pagination from '../components/Pagination';

export default function StudentHistory() {
  const { t } = useLanguage();
  const [overview, setOverview] = useState(null);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/reports/student/overview')
      .then(({ data }) => setOverview(data))
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useEffect(() => {
    api.get(`/attendance/my?page=${page}&limit=10`)
      .then(({ data }) => { setRecords(data.attendance); setPagination(data.pagination); })
      .catch((e) => setError(getErrorMessage(e)));
  }, [page]);

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('My Attendance History')}</h2>
      <Alert>{error}</Alert>
      {overview?.lowAttendance && (
        <Alert type="warning">{t('Low attendance warning: {percentage}% (below 75%). Present {present} of {total} classes.', { percentage: overview.percentage, present: overview.presentPeriods, total: overview.totalPeriods })}</Alert>
      )}
      {overview && (
        <div className="card overflow-x-auto">
          <h3 className="mb-4 text-xl font-bold">{t('Course-wise summary')}</h3>
          {overview.courses.length === 0 ? <p className="text-slate-500">{t('No enrolled course yet.')}</p>
            : <table className="w-full min-w-[620px] text-left text-sm">
                <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Course')}</th><th>{t('Total periods')}</th><th>{t('Present periods')}</th><th>{t('Absent')}</th><th>{t('Percentage')}</th></tr></thead>
                <tbody>{overview.courses.map(({ course, totalPeriods, presentPeriods, absentPeriods, percentage, lowAttendance }) => (
                  <tr key={course._id} className="border-b last:border-0">
                    <td className="py-3 font-medium">{course.courseCode} — {course.courseName}</td>
                    <td>{totalPeriods}</td><td>{presentPeriods}</td><td>{absentPeriods}</td>
                    <td className={lowAttendance ? 'font-bold text-red-600' : 'font-bold text-blue-800'}>{percentage}%</td>
                  </tr>))}
                </tbody>
              </table>}
        </div>
      )}
      <div className="card overflow-x-auto">
        <h3 className="mb-4 text-xl font-bold">{t('Present class records')}</h3>
        {records.length === 0 ? <p className="text-slate-500">{t('No attendance marked yet. Absent classes are counted in the summary above (total − present).')}</p>
          : <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Course')}</th><th>{t('Date')}</th><th>{t('Periods')}</th><th>{t('Credited')}</th><th>{t('Status')}</th></tr></thead>
              <tbody>{records.map((r) => (
                <tr key={r._id} className="border-b last:border-0">
                  <td className="py-3">{r.courseId?.courseCode} — {r.courseId?.courseName}</td>
                  <td>{r.sessionId?.dateKey || new Date(r.date).toLocaleDateString()}</td>
                  <td>{r.sessionId?.periodCount || 1}</td>
                  <td className="font-semibold">{r.periodsCredited ?? 1}</td>
                  <td className="font-semibold capitalize text-green-700">{t(r.status)}</td>
                </tr>))}
              </tbody>
            </table>}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>
    </div>
  );
}
