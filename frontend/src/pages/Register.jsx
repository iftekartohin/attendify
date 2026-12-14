import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import LanguageToggle from '../components/LanguageToggle';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { useLanguage } from '../context/LanguageContext';

export default function Register() {
  const { t } = useLanguage();
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', studentId: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { await register(form.name, form.email, form.password, form.studentId.trim()); navigate('/student'); }
    catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <div className="auth-bg relative flex min-h-screen items-center justify-center gap-14 p-4 sm:p-8">
        <div className="absolute right-4 top-4 z-10"><LanguageToggle /></div>

        <div className="relative hidden w-full max-w-lg text-white lg:block">
          <div className="flex items-center gap-3">
            <div className="logo-mark">🎓</div>
            <div>
              <p className="text-3xl font-extrabold tracking-tight">Attendify</p>
              <p className="text-sm font-medium text-teal-100">{t('Smart Campus Platform')}</p>
            </div>
          </div>
          <h2 className="mt-10 text-4xl font-extrabold leading-tight">
            {t('Attendance, classroom and canteen — all in one place.')}
          </h2>
          <ul className="mt-8 space-y-3 text-teal-50">
            <li className="auth-feature"><span>📷</span> {t('Rotating QR attendance — stop proxy easily')}</li>
            <li className="auth-feature"><span>🎓</span> {t('Notice, assignment, quiz, marks — in one dashboard')}</li>
            <li className="auth-feature"><span>🍽️</span> {t('Campus canteen — Cash on Delivery, bKash/Nagad QR payment')}</li>
            <li className="auth-feature"><span>📊</span> {t('Live report, Excel/PDF download, defaulter list')}</li>
          </ul>
        </div>

      <form onSubmit={submit} className="w-full max-w-md rounded-3xl bg-white/95 p-8 shadow-2xl backdrop-blur">
        <div className="mb-5 flex items-center gap-3 lg:hidden">
          <div className="logo-mark">🎓</div>
          <div>
            <h1 className="text-2xl font-extrabold text-blue-900">Attendify</h1>
            <p className="text-sm text-slate-500">{t('Smart Campus Platform')}</p>
          </div>
        </div>
        <h1 className="text-3xl font-extrabold text-blue-900">{t('Student Registration')}</h1>
        <p className="mb-4 mt-1 text-slate-500">{t('Create your Attendify student account.')}</p>
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
          <p className="font-bold">🎓 {t('This registration is for students only.')}</p>
          <p className="mt-1 text-xs text-amber-900">{t('Teacher and canteen manager access is given after approval — they cannot register themselves into those roles.')}</p>
        </div>
        <div className="space-y-4">
          <Alert>{error}</Alert>
          <div><label className="mb-1 block font-medium">{t('Full name')}</label>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="mb-1 block font-medium">{t('Student ID')}</label>
            <input className="input" required placeholder="C241073" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} />
            <p className="mt-1 text-xs text-slate-500">{t('Your university student ID — teachers use it to identify you.')}</p></div>
          <div><label className="mb-1 block font-medium">{t('Email')}</label>
            <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="mb-1 block font-medium">{t('Password')}</label>
            <input className="input" type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? <><span className="spinner" aria-hidden /> {t('Creating account...')}</> : t('Register as Student')}</button>
          <GoogleSignInButton onError={setError} />
          <p className="text-center text-sm text-slate-600">{t('Already have an account?')} <Link className="font-semibold text-blue-700" to="/login">{t('Login')}</Link></p>
        </div>
      </form>
    </div>
  );
}
