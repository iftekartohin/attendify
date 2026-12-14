import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import LanguageToggle from '../components/LanguageToggle';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { useLanguage } from '../context/LanguageContext';
import { roleHome } from '../services/roleHome';

const ROLE_TABS = [
  {
    id: 'teacher',
    icon: '👨‍🏫',
    label: 'Teacher',
    guidance: 'For teachers: manage your own courses, QR attendance, classroom and reports.',
    demoEmail: 'teacher@attendify.demo',
    demoPassword: 'Teacher123',
  },
  {
    id: 'student',
    icon: '🎓',
    label: 'Student',
    guidance: 'For students: join courses with a code, scan QR for attendance and order from the canteen.',
    demoEmail: 'student@attendify.demo',
    demoPassword: 'Student123',
  },
  {
    id: 'canteen',
    icon: '🍽️',
    label: 'Canteen Manager',
    guidance: 'For the canteen manager: manage the menu, orders, stock and payments.',
    demoEmail: 'canteen@attendify.demo',
    demoPassword: 'Canteen123',
  },
];

export default function Login() {
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [selectedRole, setSelectedRole] = useState('student');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const activeRole = ROLE_TABS.find((role) => role.id === selectedRole) || ROLE_TABS[1];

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
        <p className="mb-4 mt-1 text-slate-500">{t('Login to your Attendify account.')}</p>

        <p className="mb-2 text-sm font-semibold text-slate-700">{t('Who is logging in?')}</p>
        <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={t('Who is logging in?')}>
          {ROLE_TABS.map((role) => {
            const selected = role.id === selectedRole;
            return (
              <button
                key={role.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedRole(role.id)}
                className={`rounded-2xl border px-2 py-3 text-center transition focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${
                  selected
                    ? 'border-teal-700 bg-teal-700 text-white shadow-md shadow-teal-900/20'
                    : 'border-teal-100 bg-teal-50/70 text-teal-950 hover:border-amber-300 hover:bg-amber-50'
                }`}
              >
                <span className="block text-xl leading-none" aria-hidden>{role.icon}</span>
                <span className="mt-1 block text-xs font-bold leading-tight sm:text-sm">{t(role.label)}</span>
              </button>
            );
          })}
        </div>

        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950" aria-live="polite">
          <p className="font-medium">{t(activeRole.guidance)}</p>
          <p className="mt-2 text-xs leading-relaxed text-amber-900">
            <span className="font-bold">{t('Demo login:')}</span>{' '}
            <span className="break-all font-mono">{activeRole.demoEmail}</span>
            {' / '}
            <span className="font-mono">{activeRole.demoPassword}</span>
          </p>
          <p className="mt-2 border-t border-amber-200/80 pt-2 text-xs font-semibold leading-relaxed text-teal-900">
            {t('Use your own email and password — your account decides your role automatically.')}
          </p>
        </div>

        <div className="space-y-4">
          <Alert>{error}</Alert>
          <div><label className="mb-1 block font-medium">{t('Email')}</label>
            <input className="input" type="email" required placeholder={activeRole.demoEmail} autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="mb-1 block font-medium">{t('Password')}</label>
            <input className="input" type="password" required placeholder={t('Your password')} autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? <><span className="spinner" aria-hidden /> {t('Logging in…')}</> : t('Login →')}</button>
          <GoogleSignInButton onError={setError} />
          <p className="text-center text-sm text-slate-600">{t('New to Attendify?')} <Link className="font-semibold text-blue-700" to="/register">{t('Register here')}</Link></p>
          <p className="text-center text-xs leading-relaxed text-slate-400">{t('Teacher, student and canteen manager can all register directly with their own ID, email and password.')}</p>
        </div>
      </form>
    </div>
  );
}
