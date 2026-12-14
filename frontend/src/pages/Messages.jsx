import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import { useLanguage } from '../context/LanguageContext';

export default function Messages() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get('/messages/contacts').then(({ data }) => {
      setContacts(data.contacts);
      if (data.contacts[0]) setActiveId(data.contacts[0]._id);
    }).catch((e) => setError(getErrorMessage(e)));
  }, []);

  const load = useCallback(() => {
    if (!activeId) return;
    api.get(`/messages/${activeId}`).then(({ data }) => setMessages(data.messages)).catch((e) => setError(getErrorMessage(e)));
  }, [activeId]);
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    try {
      await api.post('/messages', { toUserId: activeId, text });
      setText(''); load();
    } catch (err) { setError(getErrorMessage(err)); }
  };

  const myId = user?.id || user?._id;
  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Messages')}</h2>
      <Alert>{error}</Alert>
      <div className="grid gap-4 md:grid-cols-[260px_1fr]">
        <div className="card space-y-1">
          <h3 className="mb-2 font-bold">{user?.role === 'teacher' ? t('My students') : t('My teachers')}</h3>
          {contacts.length === 0 && <p className="text-sm text-slate-500">{t('No contacts yet. Enroll in / create a course first.')}</p>}
          {contacts.map((c) => (
            <button key={c._id} onClick={() => setActiveId(c._id)}
              className={`block w-full rounded-lg px-3 py-2 text-left ${activeId === c._id ? 'bg-blue-700 text-white' : 'hover:bg-blue-50'}`}>
              <span className="font-medium">{c.name}</span>
              <span className={`block text-xs ${activeId === c._id ? 'text-blue-100' : 'text-slate-500'}`}>{c.email}</span>
            </button>
          ))}
        </div>
        <div className="card flex min-h-[420px] flex-col">
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {messages.length === 0 && <p className="text-slate-500">{t('No messages yet. Say hello!')}</p>}
            {messages.map((m) => {
              const mine = String(m.fromId) === String(myId);
              return (
                <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-2xl px-3 py-2 ${mine ? 'bg-blue-700 text-white' : 'bg-slate-100'}`}>
                    <p>{m.text}</p>
                    <p className={`text-xs ${mine ? 'text-blue-200' : 'text-slate-400'}`}>{new Date(m.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
          <form className="mt-3 flex gap-2 border-t pt-3" onSubmit={send}>
            <input className="input" placeholder={t('Write a message...')} required value={text} onChange={(e) => setText(e.target.value)} disabled={!activeId} />
            <button className="btn-primary shrink-0" disabled={!activeId}>{t('Send')}</button>
          </form>
        </div>
      </div>
    </div>
  );
}
