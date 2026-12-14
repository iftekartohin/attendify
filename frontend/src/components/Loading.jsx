import { useLanguage } from '../context/LanguageContext';

// Friendly loading state: spinner + skeleton cards instead of plain text.
export default function Loading({ label }) {
  const { t } = useLanguage();
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <p className="flex items-center gap-2 font-medium text-blue-800">
        <span className="spinner" aria-hidden /> {label || t('Loading...')}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}
      </div>
      <div className="skeleton h-40" aria-hidden />
    </div>
  );
}
