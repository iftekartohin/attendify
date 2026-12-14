import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import LanguageToggle from '../components/LanguageToggle';
import { useLanguage } from '../context/LanguageContext';

const teacherLinks = [
  ['/teacher', '🏠', 'Overview'],
  ['/teacher/courses', '📚', 'My Courses'],
  ['/teacher/session', '📷', 'QR Session'],
  ['/teacher/reports', '📊', 'Reports'],
  ['/teacher/classroom', '🎓', 'Classroom'],
  ['/teacher/routine', '🗓️', 'Routine & Exams'],
  ['/teacher/leave', '📝', 'Leave Requests'],
  ['/teacher/messages', '💬', 'Messages'],
  ['/teacher/campus', '🏫', 'Campus'],
  ['/teacher/canteen', '🍽️', 'Canteen'],
  ['/teacher/users', '👥', 'Manage Users'],
  ['/teacher/profile', '👤', 'Profile'],
];
const canteenLinks = [
  ['/canteen', '🍽️', 'Canteen Management'],
  ['/canteen/profile', '👤', 'Profile'],
];
const studentLinks = [
  ['/student', '🏠', 'Overview'],
  ['/student/courses', '📚', 'Courses'],
  ['/student/scan', '📷', 'Scan QR'],
  ['/student/history', '✅', 'My Attendance'],
  ['/student/classroom', '🎓', 'Classroom'],
  ['/student/routine', '🗓️', 'Routine & Exams'],
  ['/student/leave', '📝', 'Leave'],
  ['/student/messages', '💬', 'Messages'],
  ['/student/campus', '🏫', 'Campus'],
  ['/student/canteen', '🍽️', 'Canteen'],
  ['/student/tools', '🧮', 'Tools'],
  ['/student/profile', '👤', 'Profile'],
];

export default function DashboardLayout() {
  const { t } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const links = user?.role === 'teacher' ? teacherLinks : user?.role === 'canteen' ? canteenLinks : studentLinks;
  const base = user?.role === 'teacher' ? '/teacher' : user?.role === 'canteen' ? '/canteen' : '/student';

  useEffect(() => {
    const load = () => api.get('/notifications').then(({ data }) => setUnread(data.unread)).catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [user?.role]);

  const handleLogout = () => { logout(); navigate('/login'); };
  const linkClass = ({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : 'nav-link-idle'}`;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="bg-gradient-to-b from-blue-950 via-blue-900 to-blue-800 text-white shadow-xl lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div className="logo-mark">🎓</div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Attendify</h1>
              <p className="text-xs font-medium text-blue-200">{t('Smart Campus Platform')}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="rounded-xl bg-white/10 px-3 py-1.5 text-sm font-semibold transition hover:bg-white/20 lg:hidden">{t('Logout')}</button>
        </div>

        <div className="mx-4 mb-3 flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm ring-1 ring-white/10">
          {user?.photo
            ? <img src={user.photo} alt="" className="h-11 w-11 rounded-full object-cover ring-2 ring-white/40" />
            : <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 font-bold ring-2 ring-white/30">{(user?.name || '?')[0]}</div>}
          <div className="min-w-0">
            <p className="truncate font-semibold text-white">{user?.name}</p>
            <p className="truncate capitalize text-blue-200">{t(user?.role)} · {user?.email}</p>
          </div>
        </div>

        <div className="px-4 pb-3"><LanguageToggle dark /></div>

        <nav className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-4 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:pb-2">
          <NavLink to={`${base}/notifications`} className={linkClass}>
            <span aria-hidden>🔔</span> {t('Notifications')}
            {unread > 0 && <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white shadow">{unread}</span>}
          </NavLink>
          {links.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/teacher' || to === '/student' || to === '/canteen'} className={linkClass}>
              <span aria-hidden>{icon}</span> {t(label)}
            </NavLink>
          ))}
        </nav>

        <div className="hidden px-4 pb-5 lg:block">
          <button onClick={handleLogout} className="nav-link nav-link-idle w-full text-left">
            <span aria-hidden>🚪</span> {t('Logout')}
          </button>
          <p className="mt-3 px-2 text-[11px] leading-relaxed text-blue-300/80">
            {t('QR attendance · Classroom · Canteen — all in one place')}
          </p>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-16 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
