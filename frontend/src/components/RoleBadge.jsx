import { useLanguage } from '../context/LanguageContext';

export const ROLE_META = {
  teacher: { icon: '👨‍🏫', label: 'Teacher' },
  student: { icon: '🎓', label: 'Student' },
  canteen: { icon: '🍽️', label: 'Canteen Manager' },
};

export default function RoleBadge({ role, className = '' }) {
  const { t } = useLanguage();
  const meta = ROLE_META[role] || { icon: '👤', label: role || 'User' };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-300 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-teal-950 shadow-sm ring-1 ring-amber-100/70 ${className}`}
      aria-label={t(meta.label)}
    >
      <span aria-hidden>{meta.icon}</span>
      {t(meta.label)}
    </span>
  );
}
