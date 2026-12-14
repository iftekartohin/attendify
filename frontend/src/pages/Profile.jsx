import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';

export default function Profile() {
  const { t } = useLanguage();
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({});
  const [qrCode, setQrCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (user) setForm({
      name: user.name || '', studentId: user.studentId || '',
      semester: user.semester || '', section: user.section || '', photo: user.photo || '',
    });
    api.get('/auth/id-card').then(({ data }) => setQrCode(data.qrCode)).catch(() => {});
  }, [user?.id]);

  const onPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      // Shrink the photo so it stays small enough to store.
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 240;
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const scale = Math.max(size / img.width, size / img.height);
        ctx.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale);
        set('photo', canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const save = async (e) => {
    e.preventDefault(); setError(''); setMessage('');
    try {
      const { data } = await api.put('/auth/profile', form);
      setUser(data.user);
      setMessage(t('Profile updated.'));
    } catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('My Profile')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>

      <div className="grid gap-4 lg:grid-cols-2">
        <form className="card space-y-3" onSubmit={save}>
          <div className="flex items-center gap-4">
            {form.photo
              ? <img src={form.photo} alt={t('Profile')} className="h-20 w-20 rounded-full object-cover" />
              : <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-3xl font-bold text-blue-800">{(form.name || '?')[0]}</div>}
            <label className="btn-outline cursor-pointer">
              {t('Upload photo')}
              <input type="file" accept="image/*" className="hidden" onChange={onPhoto} />
            </label>
          </div>
          <label className="block text-sm font-medium">{t('Full name')}
            <input className="input mt-1" value={form.name || ''} onChange={(e) => set('name', e.target.value)} required />
          </label>
          <label className="block text-sm font-medium">{t('Email')}
            <input className="input mt-1 bg-slate-100" value={user?.email || ''} disabled />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="text-sm font-medium">{t('Student ID')}
              <input className="input mt-1" placeholder="C2210xx" value={form.studentId || ''} onChange={(e) => set('studentId', e.target.value)} />
            </label>
            <label className="text-sm font-medium">{t('Semester')}
              <input className="input mt-1" placeholder="5th" value={form.semester || ''} onChange={(e) => set('semester', e.target.value)} />
            </label>
            <label className="text-sm font-medium">{t('Section')}
              <input className="input mt-1" placeholder="A" value={form.section || ''} onChange={(e) => set('section', e.target.value)} />
            </label>
          </div>
          <button className="btn-primary">{t('Save Profile')}</button>
        </form>

        <div className="card">
          <h3 className="mb-3 text-lg font-bold">{t('Digital ID Card')}</h3>
          <div className="mx-auto max-w-sm rounded-2xl bg-gradient-to-br from-blue-800 to-blue-600 p-5 text-white shadow">
            <div className="flex items-center justify-between">
              <p className="text-xl font-extrabold">Attendify</p>
              <p className="text-xs uppercase tracking-wide text-blue-200">{t(user?.role)} ID</p>
            </div>
            <div className="mt-4 flex items-center gap-4">
              {form.photo
                ? <img src={form.photo} alt="" className="h-16 w-16 rounded-xl object-cover" />
                : <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white/20 text-2xl font-bold">{(form.name || '?')[0]}</div>}
              <div className="text-sm">
                <p className="text-lg font-bold leading-tight">{form.name}</p>
                <p className="text-blue-100">{user?.email}</p>
                {form.studentId && <p>ID: {form.studentId}</p>}
                {(form.semester || form.section) && <p>{form.semester} semester{form.section ? ` · Section ${form.section}` : ''}</p>}
              </div>
            </div>
            {qrCode && <img src={qrCode} alt={t('ID QR code')} className="mx-auto mt-4 h-36 w-36 rounded-lg bg-white p-1" />}
          </div>
          <p className="mt-3 text-center text-sm text-slate-500">{t('Show this QR code as your digital student ID.')}</p>
        </div>
      </div>
    </div>
  );
}
