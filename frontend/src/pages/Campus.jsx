import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';
import Pagination from '../components/Pagination';

export default function Campus() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const [tab, setTab] = useState(t('Library'));
  const [books, setBooks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState('');
  const [booksPagination, setBooksPagination] = useState(null);
  const [booksPage, setBooksPage] = useState(1);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const load = useCallback(async (q = query, p = booksPage) => {
    try {
      const [b, i, e] = await Promise.all([
        api.get(`/books?page=${p}&limit=9${q ? `&q=${encodeURIComponent(q)}` : ''}`),
        api.get('/book-issues'),
        api.get('/events'),
      ]);
      setBooks(b.data.books); setBooksPagination(b.data.pagination);
      setIssues(i.data.issues); setEvents(e.data.events);
    } catch (err) { setError(getErrorMessage(err)); }
  }, [query, booksPage]);
  const firstLoad = useRef(true);
  useEffect(() => { load('', 1); }, []);
  useEffect(() => {
    if (firstLoad.current) { firstLoad.current = false; return; }
    load(query, booksPage);
  }, [booksPage]);

  const act = async (fn, msg) => {
    setError(''); setMessage('');
    try { await fn(); if (msg) setMessage(msg); setForm({}); await load(); }
    catch (err) { setError(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Campus')}</h2>
      <Alert>{error}</Alert><Alert type="success">{message}</Alert>
      <div className="flex gap-2">
        {['Library', 'Events'].map((tabName) => (
          <button key={tabName} onClick={() => setTab(tabName)}
            className={`rounded-lg px-3 py-1.5 font-medium ${tab === tabName ? 'bg-blue-700 text-white' : 'border border-blue-200 bg-white text-blue-800'}`}>{t(tabName)}</button>
        ))}
      </div>

      {tab === 'Library' && (
        <div className="space-y-4">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setBooksPage(1); load(query, 1); }}>
            <input className="input" placeholder={t('Search books by title, author, category...')} value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="btn-primary shrink-0">{t('Search')}</button>
          </form>
          {isTeacher && (
            <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/books', { title: form.title, author: form.author, category: form.category, copies: form.copies }), t('Book added.')); }}>
              <h3 className="text-lg font-bold sm:col-span-2">{t('Add book')}</h3>
              <input className="input" placeholder={t('Book title')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
              <input className="input" placeholder={t('Author')} value={form.author || ''} onChange={(e) => set('author', e.target.value)} />
              <input className="input" placeholder={t('Category')} value={form.category || ''} onChange={(e) => set('category', e.target.value)} />
              <input className="input" type="number" min="1" placeholder={t('Copies')} value={form.copies || ''} onChange={(e) => set('copies', e.target.value)} />
              <button className="btn-primary sm:col-span-2">{t('Add Book')}</button>
            </form>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {books.map((b) => (
              <div key={b._id} className="card space-y-1">
                <p className="text-3xl">📖</p>
                <h4 className="font-bold">{b.title}</h4>
                <p className="text-sm text-slate-600">{b.author} · {b.category}</p>
                <p className={`text-sm font-medium ${b.available > 0 ? 'text-green-700' : 'text-red-600'}`}>
                  {b.available > 0 ? `${b.available} of ${b.copies} available` : t('All copies issued')}
                </p>
                {!isTeacher && (
                  <button className="btn-primary mt-2" disabled={b.available < 1}
                    onClick={() => act(() => api.post(`/books/${b._id}/issue`), t('Issue request sent.'))}>
                    {t('Request Issue')}
                  </button>
                )}
              </div>
            ))}
            {books.length === 0 && <p className="text-slate-500">{t('No books found.')}</p>}
          </div>
          <Pagination pagination={booksPagination} onPageChange={setBooksPage} />

          <div className="card">
            <h3 className="mb-3 text-xl font-bold">{isTeacher ? t('Issue requests') : t('My borrowed books')}</h3>
            {issues.length === 0 ? <p className="text-slate-500">{t('Nothing here yet.')}</p> : issues.map((i) => (
              <div key={i._id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0">
                <div>
                  <p className="font-medium">{i.bookId?.title}</p>
                  <p className="text-sm text-slate-500">
                    {isTeacher && `${i.studentId?.name} · `}{t('Status')}: <b className="capitalize">{t(i.status)}</b>
                    {i.issuedAt && ` · issued ${new Date(i.issuedAt).toLocaleDateString()}`}
                  </p>
                </div>
                {isTeacher && i.status === 'pending' && (
                  <div className="flex gap-2">
                    <button className="btn-primary" onClick={() => act(() => api.patch(`/book-issues/${i._id}`, { status: t('approved') }), t('Book issued.'))}>{t('Approve')}</button>
                    <button className="btn-danger px-4 py-2 text-base" onClick={() => act(() => api.patch(`/book-issues/${i._id}`, { status: t('rejected') }), t('Request rejected.'))}>{t('Reject')}</button>
                  </div>
                )}
                {isTeacher && i.status === 'approved' && (
                  <button className="btn-outline" onClick={() => act(() => api.patch(`/book-issues/${i._id}`, { status: t('returned') }), t('Book returned.'))}>{t('Mark Returned')}</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'Events' && (
        <div className="space-y-4">
          {isTeacher && (
            <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/events', { title: form.title, description: form.description, date: form.date, venue: form.venue, club: form.club }), t('Event published.')); }}>
              <h3 className="text-lg font-bold sm:col-span-2">{t('Publish event / club notice')}</h3>
              <input className="input" placeholder={t('Event title')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
              <input className="input" placeholder={t('Club / organizer')} value={form.club || ''} onChange={(e) => set('club', e.target.value)} />
              <input className="input" type="date" value={form.date || ''} onChange={(e) => set('date', e.target.value)} />
              <input className="input" placeholder={t('Venue')} value={form.venue || ''} onChange={(e) => set('venue', e.target.value)} />
              <textarea className="input sm:col-span-2" placeholder={t('Description...')} value={form.description || ''} onChange={(e) => set('description', e.target.value)} />
              <button className="btn-primary sm:col-span-2">{t('Publish Event')}</button>
            </form>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {events.map((e) => (
              <div key={e._id} className="card space-y-1">
                <p className="text-3xl">🎉</p>
                <h4 className="font-bold">{e.title}</h4>
                {e.club && <p className="text-sm font-medium text-blue-700">{e.club}</p>}
                <p className="text-sm text-slate-600">
                  {e.date && new Date(e.date).toLocaleDateString()}{e.venue && ` · ${e.venue}`}
                </p>
                <p>{e.description}</p>
                {isTeacher && <button className="btn-danger mt-2" onClick={() => act(() => api.delete(`/events/${e._id}`), t('Event deleted.'))}>{t('Delete')}</button>}
              </div>
            ))}
            {events.length === 0 && <p className="text-slate-500">{t('No events yet.')}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
