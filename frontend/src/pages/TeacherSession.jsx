import { useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';
import StudentIdentity from '../components/StudentIdentity';

const ROTATE_SECONDS = 15;

export default function TeacherSession() {
  const { t } = useLanguage();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [minutes, setMinutes] = useState(5);
  const [periodCount, setPeriodCount] = useState(1); // "Periods today" weight
  const [locationCheck, setLocationCheck] = useState(false);
  const [radius, setRadius] = useState(100);
  const [active, setActive] = useState(null); // { session, qrCode, token }
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [rotateIn, setRotateIn] = useState(ROTATE_SECONDS);
  const [live, setLive] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const timers = useRef([]);

  useEffect(() => {
    api.get('/courses').then(({ data }) => {
      setCourses(data.courses);
      if (data.courses[0]) setCourseId(data.courses[0]._id);
    }).catch((e) => setError(getErrorMessage(e)));
    return () => timers.current.forEach(clearInterval);
  }, []);

  const loadSessions = async (id) => {
    if (!id) return;
    try { setSessions((await api.get(`/sessions/course/${id}`)).data.sessions); } catch { setSessions([]); }
  };
  useEffect(() => { loadSessions(courseId); }, [courseId]);

  // Auto-suggest "Periods today" from the course weekly pattern for
  // today's weekday (e.g. Sunday = 2 periods, Tuesday = 1 period).
  useEffect(() => {
    const course = courses.find((c) => c._id === courseId);
    const todayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
    const entry = (course?.schedulePattern || []).find((e) => e.day === todayName);
    setPeriodCount(entry ? entry.periods : 1);
  }, [courseId, courses]);

  const stopTimers = () => { timers.current.forEach(clearInterval); timers.current = []; };

  const startTimers = (data) => {
    stopTimers();
    const tick = () => setSecondsLeft(Math.max(0, Math.floor((new Date(data.session.expiresAt) - Date.now()) / 1000)));
    tick();
    timers.current.push(setInterval(tick, 1000));

    // Rotating QR: ask the server for a fresh token every 15 seconds.
    let countdown = ROTATE_SECONDS;
    setRotateIn(countdown);
    timers.current.push(setInterval(async () => {
      countdown -= 1;
      setRotateIn(Math.max(0, countdown));
      if (countdown <= 0) {
        countdown = ROTATE_SECONDS;
        try {
          const res = await api.post(`/sessions/${data.session.id}/rotate`);
          setActive((a) => (a ? { ...a, qrCode: res.data.qrCode, token: res.data.token } : a));
        } catch { /* session may have ended */ }
      }
    }, 1000));

    // Live present list, refreshed every 3 seconds.
    const pollLive = async () => {
      try { setLive((await api.get(`/sessions/${data.session.id}/live`)).data); } catch { /* ignore */ }
    };
    pollLive();
    timers.current.push(setInterval(pollLive, 3000));
  };

  const getLocation = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error(t('Geolocation is not supported in this browser.')));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => reject(new Error(t('Location permission denied. Allow location access or turn off the location check.'))),
      { timeout: 10000 }
    );
  });

  const start = async (e) => {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const payload = { courseId, expiresInMinutes: Number(minutes), locationCheck, periodCount: Number(periodCount) };
      if (locationCheck) {
        const loc = await getLocation();
        payload.latitude = loc.latitude;
        payload.longitude = loc.longitude;
        payload.radiusMeters = Number(radius);
      }
      const { data } = await api.post('/sessions', payload);
      setActive(data);
      setLive(null);
      startTimers(data);
      setMessage('Session started. The QR code rotates every 15 seconds, so screenshots will not work for proxy attendance.');
      loadSessions(courseId);
    } catch (err) { setError(err.message && !err.response ? err.message : getErrorMessage(err)); }
  };

  const stop = async () => {
    try {
      const { data } = await api.patch(`/sessions/${active.session.id}/stop`);
      setMessage(t('Session stopped. {count} student(s) marked present.', { count: data.presentCount }));
      setActive(null); stopTimers(); loadSessions(courseId);
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('QR Attendance Session')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>

      <form onSubmit={start} className="card space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_150px_160px_auto] sm:items-end">
          <div><label className="mb-1 block font-medium">{t('Select course')}</label>
            <select className="input" required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">{t('-- Select course --')}</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>)}
            </select></div>
          <div><label className="mb-1 block font-medium">{t('Periods today')}</label>
            <select className="input" value={periodCount} onChange={(e) => setPeriodCount(Number(e.target.value))}>
              {[1, 2, 3].map((n) => <option key={n} value={n}>{t(n === 1 ? '1 period' : n === 2 ? '2 periods' : '3 periods')}</option>)}
            </select></div>
          <div><label className="mb-1 block font-medium">{t('QR expiry (minutes)')}</label>
            <input className="input" type="number" min="1" max="120" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></div>
          <button className="btn-primary" disabled={!courseId}>{t('Generate QR Code')}</button>
        </div>
        <div className="flex flex-wrap items-center gap-4 rounded-lg bg-blue-50 px-4 py-3">
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={locationCheck} onChange={(e) => setLocationCheck(e.target.checked)} />
            {t('Location check (students must be inside the classroom)')}
          </label>
          {locationCheck && (
            <label className="flex items-center gap-2 text-sm">
              {t('Radius (metres)')}
              <input className="input w-24" type="number" min="20" max="2000" value={radius} onChange={(e) => setRadius(e.target.value)} />
            </label>
          )}
          <span className="text-sm text-slate-500">{t('Anti-proxy: rotating QR every 15s + one device per student')}{locationCheck ? ` ${t('+ location')}` : ''}.</span>
          <span className="text-sm font-medium text-blue-800">{t('One scan counts as {count} attendance(s) — a 2-period day gives 2 attendances from one scan.', { count: periodCount })}</span>
        </div>
      </form>
      {courses.length === 0 && <p className="text-slate-500">{t('Create a course first from “My Courses”.')}</p>}

      {active && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card text-center">
            <h3 className="text-xl font-bold">{t('Scan this QR code to mark attendance')}</h3>
            <p className="mt-1 font-semibold text-blue-800">{t('Periods today')}: {active.session.periodCount || 1} · {t('counts as {count} attendances', { count: active.session.periodCount || 1 })}</p>
            <img src={active.qrCode} alt={t('Attendance QR code')} className="mx-auto my-4 h-72 w-72 rounded-3xl ring-4 ring-teal-100" />
            <p className={`text-lg font-bold ${secondsLeft === 0 ? 'text-red-600' : 'text-blue-800'}`}>
              {secondsLeft === 0 ? t('QR code expired') : t('Expires in {time}', { time: `${mm}:${ss}` })}
            </p>
            <div className="countdown-bar" aria-hidden><div style={{ width: `${Math.max(0, Math.min(100, (rotateIn / 15) * 100))}%` }} /></div>
            <p className="mt-2 text-sm text-slate-500">{t('🔄 QR rotates in {seconds}s', { seconds: rotateIn })}{active.session.locationCheck ? t('· 📍 location check on ({radius}m)', { radius: active.session.radiusMeters }) : ''}</p>
            <p className="mx-auto mt-2 max-w-xl break-all text-xs text-slate-400">{t('Manual fallback code:')} {active.token}</p>
            <button onClick={stop} className="btn-danger mt-4 px-5 py-2.5 text-base">{t('Stop Session')}</button>
          </div>

          <div className="card">
            <h3 className="mb-3 text-xl font-bold">
              Live present list {live && <span className="text-base font-medium text-blue-700">({live.presentCount}/{live.enrolledCount})</span>}
            </h3>
            {!live || live.present.length === 0
              ? <p className="text-slate-500">{t('Waiting for students to scan…')}</p>
              : (
                <ul className="space-y-2">
                  {live.present.map((p, i) => (
                    <li key={i} className="flex items-center justify-between rounded-lg bg-green-50 px-3 py-2">
                      <span className="font-medium"><StudentIdentity student={p.student} prefix="✅" /></span>
                      <span className="text-sm capitalize text-slate-500">{t(p.status)} · {new Date(p.date).toLocaleTimeString()}</span>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <h3 className="mb-4 text-xl font-bold">{t('Sessions for selected course')}</h3>
        {sessions.length === 0 ? <p className="text-slate-500">{t('No session yet.')}</p>
          : <table className="w-full min-w-[620px] text-left text-sm">
              <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Date')}</th><th>{t('Periods')}</th><th>{t('Started')}</th><th>{t('Expires')}</th><th>{t('Status')}</th><th>{t('Present')}</th></tr></thead>
              <tbody>{sessions.map((s) => (
                <tr key={s._id} className="border-b last:border-0">
                  <td className="py-3">{s.dateKey || new Date(s.startTime).toLocaleDateString()}</td>
                  <td className="font-semibold">{s.periodCount || 1}</td>
                  <td>{new Date(s.startTime).toLocaleString()}</td>
                  <td>{new Date(s.expiresAt).toLocaleString()}</td>
                  <td className="capitalize">{t(s.status)}</td><td>{s.presentCount}</td>
                </tr>))}
              </tbody>
            </table>}
      </div>
    </div>
  );
}
