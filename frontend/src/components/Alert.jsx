export default function Alert({ type = 'error', children }) {
  if (!children) return null;
  const styles = type === 'success'
    ? 'border-green-200 bg-green-50 text-green-800'
    : type === 'warning'
      ? 'border-amber-200 bg-amber-50 text-amber-800'
      : 'border-red-200 bg-red-50 text-red-700';
  const icon = type === 'success' ? '✅' : type === 'warning' ? '⚠️' : '⛔';
  return (
    <div className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm ${styles}`}>
      <span aria-hidden>{icon}</span><span>{children}</span>
    </div>
  );
}
