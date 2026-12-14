import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import Pagination from '../components/Pagination';
import { useLanguage } from '../context/LanguageContext';

const ROLES = ['student', 'teacher', 'canteen'];

// Teacher-only: everyone registers directly in their chosen role with
// their own ID/email/password; a teacher can still promote/demote here.
export default function ManageUsers() {
  const { t } = useLanguage();
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page, limit: 10 });
      if (search.trim()) params.set('search', search.trim());
      const { data } = await api.get(`/users?${params}`);
      setUsers(data.users || []);
      setPagination(data.pagination || null);
    } catch (err) { setError(getErrorMessage(err)); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const changeRole = async (target, role) => {
    if (role === target.role) return;
    const ok = window.confirm(t('Change {name} from {from} to {to}?', {
      name: target.name, from: t(target.role), to: t(role),
    }));
    if (!ok) { load(); return; }
    setError(''); setMessage(''); setBusyId(target._id);
    try {
      const { data } = await api.patch(`/users/${target._id}/role`, { role });
      setUsers((list) => list.map((u) => (u._id === target._id ? data.user : u)));
      setMessage(t('{name} is now {role}.', { name: target.name, role: t(role) }));
    } catch (err) {
      setError(getErrorMessage(err));
      load();
    } finally { setBusyId(''); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-blue-900">{t('Manage Users')}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {t('Everyone registers directly with their own ID, email and password. Change a role here if needed.')}
        </p>
      </div>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>

      <div className="card space-y-4">
        <input
          className="input"
          placeholder={t('Search by name or email...')}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        {users.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-500">{t('No users found.')}</p>
        )}
        <div className="divide-y divide-slate-100">
          {users.map((u) => {
            const isSelf = String(u._id) === String(me?.id || me?._id);
            return (
              <div key={u._id} className="flex flex-wrap items-center gap-3 py-3">
                {u.photo
                  ? <img src={u.photo} alt="" className="h-11 w-11 rounded-full object-cover" />
                  : <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-800">{(u.name || '?')[0]}</div>}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-800">
                    {u.name} {isSelf && <span className="text-xs font-medium text-slate-400">({t('You')})</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{u.email}</p>
                  {(u.studentId || u.teacherId || u.managerId) && (
                    <p className="truncate text-xs font-semibold text-teal-700">
                      🪪 {t(u.role === 'teacher' ? 'Teacher ID' : u.role === 'canteen' ? 'Manager ID' : 'Student ID')}: {u.teacherId || u.managerId || u.studentId}
                    </p>
                  )}
                </div>
                <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold capitalize text-teal-700 ring-1 ring-teal-100">
                  {t(u.role)}
                </span>
                {isSelf ? (
                  <span className="text-xs text-slate-400">{t('You cannot change your own role.')}</span>
                ) : (
                  <select
                    className="input w-auto"
                    aria-label={t('Role')}
                    value={u.role}
                    disabled={busyId === u._id}
                    onChange={(e) => changeRole(u, e.target.value)}
                  >
                    {ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
                  </select>
                )}
              </div>
            );
          })}
        </div>
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>
    </div>
  );
}
