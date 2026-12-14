import { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import api, { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import StudentIdentity, { studentIdLabel, studentOptionLabel } from '../components/StudentIdentity';
import { useLanguage } from '../context/LanguageContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function TeacherReports() {
  const { t } = useLanguage();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [report, setReport] = useState(null);
  const [records, setRecords] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [manual, setManual] = useState({ sessionId: '', studentId: '', status: 'present' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/courses').then(({ data }) => {
      setCourses(data.courses);
      if (data.courses[0]) setCourseId(data.courses[0]._id);
    }).catch((e) => setError(getErrorMessage(e)));
  }, []);

  useEffect(() => {
    if (!courseId) return;
    setError('');
    Promise.all([
      api.get(`/reports/teacher/course/${courseId}`),
      api.get(`/attendance/course/${courseId}`),
      api.get(`/sessions/course/${courseId}`),
    ]).then(([r, a, s]) => { setReport(r.data); setRecords(a.data.attendance); setSessions(s.data.sessions); })
      .catch((e) => setError(getErrorMessage(e)));
  }, [courseId]);

  const download = async (kind) => {
    try {
      const res = await api.get(`/reports/teacher/course/${courseId}/export.${kind}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report?.course?.courseCode || 'attendance'}-attendance.${kind}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(getErrorMessage(e)); }
  };

  const reload = () => {
    if (!courseId) return;
    Promise.all([
      api.get(`/reports/teacher/course/${courseId}`),
      api.get(`/attendance/course/${courseId}`),
    ]).then(([r, a]) => { setReport(r.data); setRecords(a.data.attendance); }).catch((e) => setError(getErrorMessage(e)));
  };

  const saveManual = async (e) => {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const { data } = await api.post('/attendance/manual', manual);
      setMessage(data.message); reload();
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const resetDevice = async (studentId, name) => {
    setError(''); setMessage('');
    try {
      const { data } = await api.post(`/attendance/reset-device/${studentId}`);
      setMessage(`${name}: ${data.message}`);
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const chartData = report && {
    labels: report.students.map((s) => s.student?.name || t('Student')),
    datasets: [
      { label: t('Present'), data: report.students.map((s) => s.presentPeriods), backgroundColor: '#1d4ed8' },
      { label: t('Absent'), data: report.students.map((s) => s.absentPeriods), backgroundColor: '#cbd5e1' },
    ],
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Attendance Reports')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>
      <div className="card">
        <label className="mb-1 block font-medium">{t('Select course')}</label>
        <select className="input max-w-md" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">{t('-- Select course --')}</option>
          {courses.map((c) => <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>)}
        </select>
      </div>

      {report && (
        <>
          <div className="card">
            <h3 className="mb-1 text-xl font-bold">{report.course.courseCode} — {report.course.courseName}</h3>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-slate-500">{t('Total periods held: {count}', { count: report.totalPeriods })} · {t('Percentage = credited periods / total periods held. Late counts as present.')}</p>
              <div className="flex gap-2">
                <button className="btn-outline" onClick={() => download('csv')}>{t('⬇ Excel (CSV)')}</button>
                <button className="btn-outline" onClick={() => download('pdf')}>{t('⬇ PDF Report')}</button>
              </div>
            </div>
            {report.students.length === 0 ? <p className="text-slate-500">{t('No enrolled students yet.')}</p>
              : <div className="h-72"><Bar data={chartData} options={{ responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }} /></div>}
          </div>

          <div className="card overflow-x-auto">
            <h3 className="mb-4 text-xl font-bold">{t('Student-wise attendance')}</h3>
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Student ID')}</th><th>{t('Student')}</th><th>{t('Email')}</th><th>{t('Total periods')}</th><th>{t('Present periods')}</th><th>{t('Late')}</th><th>{t('Absent')}</th><th>{t('Percentage')}</th><th>{t('Device')}</th></tr></thead>
              <tbody>{report.students.map((s) => (
                <tr key={s.student?._id} className="border-b last:border-0">
                  <td className="py-3 font-mono font-bold text-teal-800">{studentIdLabel(s.student)}</td><td className="font-medium">{s.student?.name}</td><td>{s.student?.email}</td>
                  <td>{s.totalPeriods}</td><td>{s.presentPeriods}</td><td>{s.late || 0}</td><td>{s.absentPeriods}</td>
                  <td className={s.percentage < 75 && s.totalPeriods > 0 ? 'font-bold text-red-600' : 'font-bold text-blue-800'}>{s.percentage}%</td>
                  <td><button className="btn-outline px-2 py-1 text-xs" onClick={() => resetDevice(s.student?._id, s.student?.name)}>{t('Reset device')}</button></td>
                </tr>))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h3 className="mb-3 text-xl font-bold">{t('⚠️ Defaulter list (below 75%)')}</h3>
            {report.students.filter((s) => report.totalPeriods > 0 && s.percentage < 75).length === 0
              ? <p className="text-slate-500">{t('No defaulters. Everyone is at 75% or above. 🎉')}</p>
              : report.students.filter((s) => report.totalPeriods > 0 && s.percentage < 75).map((s) => (
                <p key={s.student?._id} className="border-b py-2 last:border-0">
                  <StudentIdentity student={s.student} /> — <span className="font-bold text-red-600">{s.percentage}%</span>
                  <span className="text-slate-500"> {t('· present {present}/{total}', { present: s.presentPeriods, total: s.totalPeriods })}</span>
                </p>
              ))}
          </div>

          <form className="card space-y-3" onSubmit={saveManual}>
            <h3 className="text-xl font-bold">{t('Manual correction')}</h3>
            <p className="text-sm text-slate-500">{t("Set a student's attendance for a session (present / late / absent).")}</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <select className="input" required value={manual.sessionId} onChange={(e) => setManual({ ...manual, sessionId: e.target.value })}>
                <option value="">{t('-- Session (date) --')}</option>
                {sessions.map((s) => <option key={s._id} value={s._id}>{s.dateKey || new Date(s.startTime).toLocaleDateString()} — {s.periodCount || 1} {t('Periods')}</option>)}
              </select>
              <select className="input" required value={manual.studentId} onChange={(e) => setManual({ ...manual, studentId: e.target.value })}>
                <option value="">{t('-- Student --')}</option>
                {report.students.map((s) => <option key={s.student?._id} value={s.student?._id}>{studentOptionLabel(s.student)}</option>)}
              </select>
              <select className="input" value={manual.status} onChange={(e) => setManual({ ...manual, status: e.target.value })}>
                <option value="present">{t('Present')}</option>
                <option value="late">{t('Late')}</option>
                <option value="absent">{t('Absent')}</option>
              </select>
              <button className="btn-primary">{t('Save Correction')}</button>
            </div>
            {sessions.length === 0 && <p className="text-sm text-slate-500">{t('Start a QR session first — manual correction works per session.')}</p>}
          </form>

          <div className="card overflow-x-auto">
            <h3 className="mb-4 text-xl font-bold">{t('Present records')}</h3>
            {records.length === 0 ? <p className="text-slate-500">{t('No attendance recorded yet.')}</p>
              : <table className="w-full min-w-[560px] text-left text-sm">
                  <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Student')}</th><th>{t('Date')}</th><th>{t('Periods')}</th><th>{t('Credited')}</th><th>{t('Status')}</th></tr></thead>
                  <tbody>{records.map((r) => (
                    <tr key={r._id} className="border-b last:border-0">
                      <td className="py-3"><StudentIdentity student={r.studentId} /></td>
                      <td>{r.sessionId?.dateKey || new Date(r.date).toLocaleDateString()}</td>
                  <td>{r.sessionId?.periodCount || 1}</td>
                  <td className="font-semibold">{r.periodsCredited ?? 1}</td>
                      <td className="font-semibold capitalize text-green-700">{t(r.status)}</td>
                    </tr>))}
                  </tbody>
                </table>}
          </div>
        </>
      )}
    </div>
  );
}
