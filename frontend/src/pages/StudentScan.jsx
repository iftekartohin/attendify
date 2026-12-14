import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import storage from '../services/storage';
import QrScanner from '../components/QrScanner';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';

// One device per student: this browser keeps a permanent device id, and the
// server binds the account to the first device used to mark attendance.
const getDeviceId = () => {
  let id = storage.get('attendify_device_id');
  if (!id) {
    id = (window.crypto?.randomUUID ? window.crypto.randomUUID() : `dev-${Date.now()}-${Math.random()}`);
    storage.set('attendify_device_id', id);
  }
  return id;
};

const getLocation = () => new Promise((resolve) => {
  if (!navigator.geolocation) return resolve({});
  navigator.geolocation.getCurrentPosition(
    (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
    () => resolve({}), // server explains clearly if location was required
    { timeout: 8000 }
  );
});

export default function StudentScan() {
  const { t } = useLanguage();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/enrollments/my').then(({ data }) => {
      const list = data.enrollments.map((e) => e.courseId).filter(Boolean);
      setCourses(list);
      if (list[0]) setCourseId(list[0]._id);
    }).catch((e) => setError(getErrorMessage(e)));
  }, []);

  const submitToken = async (token) => {
    setError(''); setMessage(''); setBusy(true);
    try {
      const location = await getLocation();
      const { data } = await api.post('/attendance/mark', { token, deviceId: getDeviceId(), ...location });
      setMessage(`✅ ${data.message} (${new Date(data.attendance.date).toLocaleString()})`);
      setManualToken('');
    } catch (e) { setError(getErrorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Scan Attendance QR Code')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>
      <div className="card space-y-5">
        <div>
          <label className="mb-1 block font-medium">{t('Your enrolled course')}</label>
          <select className="input max-w-md" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">{t('-- Select course --')}</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>)}
          </select>
          {courses.length === 0 && <p className="mt-2 text-sm text-slate-500">{t("Enroll in a course first, then scan the teacher's QR code.")}</p>}
          <p className="mt-2 text-sm text-slate-500">
            {t('The QR code changes every 15 seconds — scan the current one shown in class. Attendance works from your own device only, and some classes also check your location.')}
          </p>
        </div>
        <QrScanner onScan={submitToken} />
        {busy && <p className="text-center text-blue-700">{t('Submitting attendance...')}</p>}
        <form className="border-t pt-5" onSubmit={(e) => { e.preventDefault(); submitToken(manualToken.trim()); }}>
          <label className="mb-1 block font-medium">{t("Camera not working? Type the code shown under the teacher's QR")}</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input" value={manualToken} onChange={(e) => setManualToken(e.target.value)} placeholder={t('Paste attendance code')} required />
            <button className="btn-primary shrink-0" disabled={busy}>{t('Mark Present')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
