import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';
import Pagination from '../components/Pagination';

const ICONS = {
  session: '📷', 'low-attendance': '⚠️', leave: '📝', notice: '📢',
  assignment: '📚', order: '🍽️', message: '💬', quiz: '❓', marks: '🏆', info: 'ℹ️',
};

export default function Notifications() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback((p = page) => {
    api.get(`/notifications?page=${p}&limit=10`)
      .then(({ data }) => { setItems(data.notifications); setPagination(data.pagination); })
      .catch((e) => setError(getErrorMessage(e)));
  }, [page]);
  useEffect(() => { load(page); }, [load, page]);

  const readAll = async () => { await api.patch('/notifications/read-all'); load(page); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold text-blue-900">{t('Notifications')}</h2>
        <button className="btn-outline" onClick={readAll}>{t('Mark all as read')}</button>
      </div>
      <Alert>{error}</Alert>
      <div className="space-y-3">
        {items.length === 0 && <p className="text-slate-500">{t('No notifications yet.')}</p>}
        {items.map((n) => (
          <div key={n._id} className={`card flex gap-3 ${n.read ? 'opacity-70' : 'border-blue-300 bg-blue-50'}`}>
            <span className="text-2xl">{ICONS[n.type] || '🔔'}</span>
            <div className="flex-1">
              <p className="font-bold">{n.title}</p>
              {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
              <p className="text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
              {n.link && <Link className="text-sm font-medium text-blue-700 underline" to={n.link}>{t('Open')}</Link>}
            </div>
            {!n.read && <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />}
          </div>
        ))}
      </div>
      <Pagination pagination={pagination} onPageChange={setPage} />
    </div>
  );
}
