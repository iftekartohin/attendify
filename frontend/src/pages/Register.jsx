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
  { id: 'teacher', icon: '👨‍🏫', label: 'Teacher', heading: 'Teacher Registration',
    guidance: 'Register with your own Teacher ID, email and password and enter directly as a teacher.' },
  { id: 'student', icon: '🎓', label: 'Student', heading: 'Student Registration',
    guidance: 'Register with your own email and password and start using Attendify immediately.' },
  { id: 'canteen', icon: '🍽️', label: 'Canteen Manager', heading: 'Canteen Manager Registration',
    guidance: 'Register with your own email and password and enter directly as the canteen manager.' },
];

export default function Register() {
  const { t } = useLanguage();
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', studentId: '', teacherId: '', managerId: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedRole, setSelectedRole] = useState('student');
  const activeRole = ROLE_TABS.find((role) => role.id === selectedRole) || ROLE_TABS[1];

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try { const user = await register(form.name, form.email, form.password, form.studentId.trim(), selectedRole, form.teacherId.trim(), form.managerId.trim()); navigate(roleHome(user.role)); }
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
        <h1 className="text-3xl font-extrabold text-blue-900">{t(activeRole.heading)}</h1>
        <p className="mb-4 mt-1 text-slate-500">{t('Create your Attendify account with your own email and password.')}</p>
        <p className="mb-2 text-sm font-semibold text-slate-700">{t('Who are you registering as?')}</p>
        <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={t('Who are you registering as?')}>
          {ROLE_TABS.map((role) => {
            const selected = role.id === selectedRole;
            return (
              <button key={role.id} type="button" role="tab" aria-selected={selected}
                onClick={() => setSelectedRole(role.id)}
                className={`rounded-2xl border px-2 py-3 text-center transition focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${
                  selected
                    ? 'border-teal-700 bg-teal-700 text-white shadow-md shadow-teal-900/20'
                    : 'border-teal-100 bg-teal-50/70 text-teal-950 hover:border-amber-300 hover:bg-amber-50'
                }`}>
                <span className="block text-xl leading-none" aria-hidden>{role.icon}</span>
                <span className="mt-1 block text-xs font-bold leading-tight sm:text-sm">{t(role.label)}</span>
              </button>
            );
          })}
        </div>
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950" aria-live="polite">
          <p className="font-medium">{activeRole.icon} {t(activeRole.guidance)}</p>
          <p className="mt-1 text-xs text-amber-900">{t('Your account will be active immediately — no waiting.')}</p>
        </div>
        <div className="space-y-4">
          <Alert>{error}</Alert>
          <div><label className="mb-1 block font-medium">{t('Full name')}</label>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          {selectedRole === 'student' && (
            <div><label className="mb-1 block font-medium">{t('Student ID')}</label>
              <input className="input" required placeholder="C241073" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} />
              <p className="mt-1 text-xs text-slate-500">{t('Your university student ID — teachers use it to identify you.')}</p></div>
          )}
          {selectedRole === 'teacher' && (
            <div><label className="mb-1 block font-medium">{t('Teacher ID')}</label>
              <input className="input" required placeholder="T-101" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} />
              <p className="mt-1 text-xs text-slate-500">{t('Your own teacher ID — students will identify you by ID, name and email.')}</p></div>
          )}
          {selectedRole === 'canteen' && (
            <div><label className="mb-1 block font-medium">{t('Manager ID (optional)')}</label>
              <input className="input" placeholder="CM-01" value={form.managerId} onChange={(e) => setForm({ ...form, managerId: e.target.value })} />
              <p className="mt-1 text-xs text-slate-500">{t('Optional canteen manager ID.')}</p></div>
          )}
          <div><label className="mb-1 block font-medium">{t('Email')}</label>
            <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="mb-1 block font-medium">{t('Password')}</label>
            <input className="input" type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? <><span className="spinner" aria-hidden /> {t('Creating account...')}</> : t('Register as {role}', { role: t(activeRole.label) })}</button>
          <GoogleSignInButton onError={setError} />
          <p className="text-center text-sm text-slate-600">{t('Already have an account?')} <Link className="font-semibold text-blue-700" to="/login">{t('Login')}</Link></p>
        </div>
      </form>
    </div>
  );
}
