import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import useCourses from '../services/useCourses';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';

const badge = (s) => s === 'approved' ? 'bg-green-100 text-green-800' : s === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800';

export default function Leave() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const { courses, courseId, setCourseId } = useCourses();
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(() => {
    api.get('/leave').then(({ data }) => setLeaves(data.leaves)).catch((e) => setError(getErrorMessage(e)));
  }, []);
  useEffect(load, [load]);

  const act = async (fn, msg) => {
    setError(''); setMessage('');
    try { await fn(); setMessage(msg); setForm({}); load(); }
    catch (e) { setError(getErrorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{isTeacher ? t('Leave Requests') : t('Leave Application')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>

      {!isTeacher && (
        <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/leave', { courseId, fromDate: form.fromDate, toDate: form.toDate, reason: form.reason }), t('Leave application submitted.')); }}>
          <select className="input sm:col-span-2" value={courseId} onChange={(e) => setCourseId(e.target.value)} required>
            <option value="">{t('-- Select course --')}</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>)}
          </select>
          <label className="text-sm">{t('From')}<input className="input mt-1" type="date" required value={form.fromDate || ''} onChange={(e) => set('fromDate', e.target.value)} /></label>
          <label className="text-sm">{t('To')}<input className="input mt-1" type="date" required value={form.toDate || ''} onChange={(e) => set('toDate', e.target.value)} /></label>
          <textarea className="input sm:col-span-2" placeholder={t('Reason for leave...')} required value={form.reason || ''} onChange={(e) => set('reason', e.target.value)} />
          <button className="btn-primary sm:col-span-2">{t('Submit Application')}</button>
        </form>
      )}

      <div className="space-y-3">
        {leaves.length === 0 && <p className="text-slate-500">{t('No leave applications.')}</p>}
        {leaves.map((l) => (
          <div key={l._id} className="card space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">{l.courseId?.courseCode} — {l.courseId?.courseName}</p>
              <span className={`rounded-full px-3 py-0.5 text-sm font-semibold capitalize ${badge(l.status)}`}>{t(l.status)}</span>
            </div>
            {isTeacher && <p className="text-sm text-slate-600">{l.studentId?.name} ({l.studentId?.email})</p>}
            <p className="text-sm">{new Date(l.fromDate).toLocaleDateString()} → {new Date(l.toDate).toLocaleDateString()}</p>
            <p>{l.reason}</p>
            {l.teacherNote && <p className="text-sm text-slate-600">{t('Teacher note:')} {l.teacherNote}</p>}
            {isTeacher && l.status === 'pending' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <input className="input w-64" placeholder={t('Note (optional)')} value={form[`n-${l._id}`] || ''} onChange={(e) => set(`n-${l._id}`, e.target.value)} />
                <button className="btn-primary" onClick={() => act(() => api.patch(`/leave/${l._id}`, { status: t('approved'), teacherNote: form[`n-${l._id}`] }), t('Leave approved.'))}>{t('Approve')}</button>
                <button className="btn-danger px-4 py-2 text-base" onClick={() => act(() => api.patch(`/leave/${l._id}`, { status: t('rejected'), teacherNote: form[`n-${l._id}`] }), t('Leave rejected.'))}>{t('Reject')}</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
