import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import LanguageToggle from '../components/LanguageToggle';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { useLanguage } from '../context/LanguageContext';
import { roleHome } from '../services/roleHome';

export default function Login() {
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const user = await login(form.email, form.password);
      navigate(roleHome(user.role));
    } catch (err) { setError(getErrorMessage(err)); } finally { setBusy(false); }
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
        <h1 className="hidden text-3xl font-extrabold text-blue-900 lg:block">{t('Welcome back 👋')}</h1>
        <p className="mb-6 mt-1 text-slate-500">{t('Login to your Attendify account.')}</p>
        <div className="space-y-4">
          <Alert>{error}</Alert>
          <div><label className="mb-1 block font-medium">{t('Email')}</label>
            <input className="input" type="email" required placeholder="you@example.com" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="mb-1 block font-medium">{t('Password')}</label>
            <input className="input" type="password" required placeholder={t('Your password')} autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? <><span className="spinner" aria-hidden /> {t('Logging in…')}</> : t('Login →')}</button>
          <GoogleSignInButton onError={setError} />
          <p className="text-center text-sm text-slate-600">{t('New student?')} <Link className="font-semibold text-blue-700" to="/register">{t('Register here')}</Link></p>
          <p className="text-center text-xs text-slate-400">{t('Teacher and canteen manager accounts are created by the administrator.')}</p>
        </div>
      </form>
    </div>
  );
}
