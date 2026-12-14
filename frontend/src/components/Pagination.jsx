import { useLanguage } from '../context/LanguageContext';

// Pagination controls for list pages. `pagination` is the object returned
// by the API: { page, limit, total, totalPages, hasNextPage, hasPrevPage }.
// Renders nothing until the first response arrives; with a single page it
// still shows "Page 1 of 1 · Showing 1–N of N" so users can see the total.
export default function Pagination({ pagination, onPageChange }) {
  const { t } = useLanguage();
  if (!pagination || pagination.total === 0) return null;

  const { page, limit, total, totalPages, hasNextPage, hasPrevPage } = pagination;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  // Compact page-number window: current page ± 2.
  const pages = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(totalPages, page + 2); p += 1) {
    pages.push(p);
  }

  const btn = 'rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-sm font-semibold text-blue-700 shadow-sm transition hover:border-blue-400 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <nav aria-label={t('Pagination')} className="flex flex-wrap items-center justify-between gap-3 pt-2">
      <p className="text-sm text-slate-500">
        {t('Showing {from}–{to} of {total}', { from, to, total })}
        {' · '}
        {t('Page {page} of {totalPages}', { page, totalPages })}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={btn} disabled={!hasPrevPage} onClick={() => onPageChange(page - 1)}>
          ← {t('Previous')}
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            className={p === page
              ? 'rounded-lg bg-gradient-to-r from-teal-700 to-emerald-600 px-3 py-1.5 text-sm font-bold text-white shadow-md shadow-teal-700/25'
              : btn}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        ))}
        <button type="button" className={btn} disabled={!hasNextPage} onClick={() => onPageChange(page + 1)}>
          {t('Next')} →
        </button>
      </div>
    </nav>
  );
}
