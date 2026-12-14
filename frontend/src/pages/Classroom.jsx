import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import useCourses from '../services/useCourses';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import CoursePicker from '../components/CoursePicker';
import { useLanguage } from '../context/LanguageContext';

const TABS = ['Notices', 'Materials', 'Assignments', 'Quiz', 'Marks', 'Forum', 'Feedback'];
const fmt = (d) => (d ? new Date(d).toLocaleString() : '');

export default function Classroom() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const { courses, courseId, setCourseId, error: courseError } = useCourses();
  const [tab, setTab] = useState(t('Notices'));
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [data, setData] = useState({});
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState({});
  const [quizDraft, setQuizDraft] = useState([{ question: '', options: ['', '', '', ''], correctIndex: 0 }]);
  const [answers, setAnswers] = useState({});

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const fail = (e) => setError(getErrorMessage(e));

  const load = useCallback(async () => {
    if (!courseId) return;
    setError('');
    try {
      const paths = {
        Notices: `/notices?courseId=${courseId}`,
        Materials: `/materials?courseId=${courseId}`,
        Assignments: `/assignments?courseId=${courseId}`,
        Quiz: `/quizzes?courseId=${courseId}`,
        Marks: `/marks?courseId=${courseId}`,
        Forum: `/forum?courseId=${courseId}`,
        Feedback: `/feedback?courseId=${courseId}`,
      };
      const { data: res } = await api.get(paths[tab]);
      setData((d) => ({ ...d, [tab]: res }));
      if (isTeacher && (tab === 'Marks')) {
        const s = await api.get(`/courses/${courseId}/students`);
        setStudents(s.data.students.map((x) => x.student).filter(Boolean));
      }
    } catch (e) { fail(e); }
  }, [courseId, tab, isTeacher]);

  useEffect(() => { load(); }, [load]);

  const act = async (fn, okMsg) => {
    setError(''); setMessage('');
    try { await fn(); if (okMsg) setMessage(okMsg); setForm({}); await load(); }
    catch (e) { fail(e); }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Classroom')}</h2>
      <Alert>{error || courseError}</Alert><Alert type="success">{message}</Alert>
      <CoursePicker courses={courses} courseId={courseId} setCourseId={setCourseId} />

      <div className="flex flex-wrap gap-2">
        {TABS.map((tabName) => (
          <button key={tabName} onClick={() => setTab(tabName)}
            className={`rounded-lg px-3 py-1.5 font-medium ${tab === tabName ? 'bg-blue-700 text-white' : 'bg-white text-blue-800 border border-blue-200'}`}>
            {t(tabName)}
          </button>
        ))}
      </div>

      {!courseId && <p className="text-slate-500">{t('Select a course to continue.')}</p>}

      {courseId && tab === 'Notices' && (
        <div className="space-y-4">
          {isTeacher && (
            <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/notices', { courseId, title: form.title, body: form.body }), t('Notice published.')); }}>
              <h3 className="text-lg font-bold">{t('Publish notice')}</h3>
              <input className="input" placeholder={t('Notice title')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
              <textarea className="input" placeholder={t('Details...')} value={form.body || ''} onChange={(e) => set('body', e.target.value)} />
              <button className="btn-primary">{t('Publish')}</button>
            </form>
          )}
          {(data.Notices?.notices || []).map((n) => (
            <div key={n._id} className="card space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div><h4 className="font-bold">{n.title}</h4><p className="text-sm text-slate-500">{fmt(n.createdAt)}</p></div>
                {isTeacher && <button className="btn-danger" onClick={() => act(() => api.delete(`/notices/${n._id}`), t('Notice deleted.'))}>{t('Delete')}</button>}
              </div>
              <p>{n.body}</p>
              <div className="space-y-1 border-t pt-2">
                {(n.comments || []).map((c, i) => <p key={i} className="text-sm"><b>{c.name}:</b> {c.text}</p>)}
                <form className="flex gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); act(() => api.post(`/notices/${n._id}/comments`, { text: form[`c-${n._id}`] })); }}>
                  <input className="input" placeholder={t('Write a comment / question...')} required value={form[`c-${n._id}`] || ''} onChange={(e) => set(`c-${n._id}`, e.target.value)} />
                  <button className="btn-outline shrink-0">{t('Comment')}</button>
                </form>
              </div>
            </div>
          ))}
          {(data.Notices?.notices || []).length === 0 && <p className="text-slate-500">{t('No notices yet.')}</p>}
        </div>
      )}

      {courseId && tab === 'Materials' && (
        <div className="space-y-4">
          {isTeacher && (
            <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/materials', { courseId, title: form.title, link: form.link, description: form.description }), t('Material added.')); }}>
              <h3 className="text-lg font-bold">{t('Add class material')}</h3>
              <input className="input" placeholder={t('Title (e.g. Lecture 5 slides)')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
              <input className="input" placeholder={t('Link (Google Drive / PDF URL)')} value={form.link || ''} onChange={(e) => set('link', e.target.value)} />
              <textarea className="input" placeholder={t('Description / notes...')} value={form.description || ''} onChange={(e) => set('description', e.target.value)} />
              <button className="btn-primary">{t('Add Material')}</button>
            </form>
          )}
          {(data.Materials?.materials || []).map((m) => (
            <div key={m._id} className="card flex items-start justify-between gap-3">
              <div>
                <h4 className="font-bold">{m.title}</h4>
                <p className="text-sm text-slate-500">{fmt(m.createdAt)}</p>
                {m.description && <p className="mt-1">{m.description}</p>}
                {m.link && <a className="font-medium text-blue-700 underline" href={m.link} target="_blank" rel="noreferrer">{t('Open / Download material')}</a>}
              </div>
              {isTeacher && <button className="btn-danger" onClick={() => act(() => api.delete(`/materials/${m._id}`), t('Material deleted.'))}>{t('Delete')}</button>}
            </div>
          ))}
          {(data.Materials?.materials || []).length === 0 && <p className="text-slate-500">{t('No materials yet.')}</p>}
        </div>
      )}

      {courseId && tab === 'Assignments' && (
        <div className="space-y-4">
          {isTeacher && (
            <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/assignments', { courseId, title: form.title, description: form.description, deadline: form.deadline, totalMarks: form.totalMarks }), t('Assignment created.')); }}>
              <h3 className="text-lg font-bold sm:col-span-2">{t('Create assignment')}</h3>
              <input className="input" placeholder={t('Title')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
              <input className="input" type="datetime-local" required value={form.deadline || ''} onChange={(e) => set('deadline', e.target.value)} />
              <textarea className="input sm:col-span-2" placeholder={t('Instructions...')} value={form.description || ''} onChange={(e) => set('description', e.target.value)} />
              <input className="input" type="number" min="1" placeholder="Total marks" value={form.totalMarks || ''} onChange={(e) => set('totalMarks', e.target.value)} />
              <button className="btn-primary">{t('Create Assignment')}</button>
            </form>
          )}
          {(data.Assignments?.assignments || []).map((a) => {
            const mine = !isTeacher ? a.submissions?.[0] : null;
            return (
              <div key={a._id} className="card space-y-3">
                <div>
                  <h4 className="font-bold">{a.title}</h4>
                  <p className="text-sm text-slate-500">{t('Deadline: {date} · Total marks: {marks}', { date: fmt(a.deadline), marks: a.totalMarks })}</p>
                  {a.description && <p className="mt-1">{a.description}</p>}
                </div>
                {!isTeacher && (
                  <>
                    {mine && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
                      Submitted {fmt(mine.submittedAt)}{mine.marks !== null && mine.marks !== undefined ? ` · Marks: ${mine.marks}/${a.totalMarks}` : ' · Not graded yet'}
                      {mine.feedback ? ` · Feedback: ${mine.feedback}` : ''}
                    </p>}
                    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post(`/assignments/${a._id}/submit`, { text: form[`t-${a._id}`], link: form[`l-${a._id}`] }), t('Assignment submitted.')); }}>
                      <textarea className="input" placeholder={t('Write your answer...')} value={form[`t-${a._id}`] || ''} onChange={(e) => set(`t-${a._id}`, e.target.value)} />
                      <input className="input" placeholder={t('Or paste a link (Drive/GitHub)')} value={form[`l-${a._id}`] || ''} onChange={(e) => set(`l-${a._id}`, e.target.value)} />
                      <button className="btn-primary">{mine ? t('Resubmit') : t('Submit Assignment')}</button>
                    </form>
                  </>
                )}
                {isTeacher && (
                  <div className="space-y-2">
                    <p className="font-medium">{t('Submissions ({count})', { count: a.submissions.length })}</p>
                    {a.submissions.map((s) => (
                      <form key={s.studentId} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3"
                        onSubmit={(e) => { e.preventDefault(); act(() => api.patch(`/assignments/${a._id}/grade`, { studentId: s.studentId, marks: form[`m-${a._id}-${s.studentId}`], feedback: form[`f-${a._id}-${s.studentId}`] }), t('Marks saved.')); }}>
                        <div className="min-w-40 flex-1">
                          <p className="font-medium">{s.student?.name || t('Student')}</p>
                          <p className="text-sm text-slate-600">{s.text} {s.link && <a className="text-blue-700 underline" href={s.link} target="_blank" rel="noreferrer">{s.link}</a>}</p>
                        </div>
                        <input className="input w-24" type="number" min="0" max={a.totalMarks} placeholder={t('Marks')} defaultValue={s.marks ?? ''} onChange={(e) => set(`m-${a._id}-${s.studentId}`, e.target.value)} />
                        <input className="input w-44" placeholder={t('Feedback')} defaultValue={s.feedback || ''} onChange={(e) => set(`f-${a._id}-${s.studentId}`, e.target.value)} />
                        <button className="btn-outline">{t('Save')}</button>
                      </form>
                    ))}
                    {a.submissions.length === 0 && <p className="text-sm text-slate-500">{t('No submissions yet.')}</p>}
                  </div>
                )}
              </div>
            );
          })}
          {(data.Assignments?.assignments || []).length === 0 && <p className="text-slate-500">{t('No assignments yet.')}</p>}
        </div>
      )}

      {courseId && tab === 'Quiz' && (
        <div className="space-y-4">
          {isTeacher && (
            <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/quizzes', { courseId, title: form.title, questions: quizDraft }), t('Quiz created.')); }}>
              <h3 className="text-lg font-bold">{t('Create MCQ quiz')}</h3>
              <input className="input" placeholder={t('Quiz title')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
              {quizDraft.map((q, qi) => (
                <div key={qi} className="space-y-2 rounded-lg bg-slate-50 p-3">
                  <input className="input" placeholder={`Question ${qi + 1}`} required value={q.question}
                    onChange={(e) => setQuizDraft((d) => d.map((x, i) => i === qi ? { ...x, question: e.target.value } : x))} />
                  {q.options.map((op, oi) => (
                    <label key={oi} className="flex items-center gap-2">
                      <input type="radio" name={`correct-${qi}`} checked={q.correctIndex === oi}
                        onChange={() => setQuizDraft((d) => d.map((x, i) => i === qi ? { ...x, correctIndex: oi } : x))} />
                      <input className="input" placeholder={`Option ${oi + 1}`} required value={op}
                        onChange={(e) => setQuizDraft((d) => d.map((x, i) => i === qi ? { ...x, options: x.options.map((o, j) => j === oi ? e.target.value : o) } : x))} />
                    </label>
                  ))}
                  <p className="text-xs text-slate-500">{t('Select the radio button of the correct option.')}</p>
                </div>
              ))}
              <div className="flex gap-2">
                <button type="button" className="btn-outline" onClick={() => setQuizDraft((d) => [...d, { question: '', options: ['', '', '', ''], correctIndex: 0 }])}>{t('+ Add Question')}</button>
                <button className="btn-primary">{t('Create Quiz')}</button>
              </div>
            </form>
          )}
          {(data.Quiz?.quizzes || []).map((q) => (
            <div key={q._id} className="card space-y-3">
              <h4 className="font-bold">{q.title} <span className="text-sm font-normal text-slate-500">({q.questions.length} questions)</span></h4>
              {isTeacher && (
                <div>
                  <p className="font-medium">{t('Scores ({count})', { count: q.attempts?.length || 0 })}</p>
                  {(q.attempts || []).map((a, i) => <p key={i} className="text-sm">{a.student?.name || t('Student')} — <b>{a.score}/{a.total}</b></p>)}
                </div>
              )}
              {!isTeacher && (q.myAttempt
                ? <p className="rounded-lg bg-green-50 px-3 py-2 font-medium text-green-800">{t('Your score: {score}/{total}', { score: q.myAttempt.score, total: q.myAttempt.total })}</p>
                : (
                  <form className="space-y-3" onSubmit={(e) => {
                    e.preventDefault();
                    act(async () => {
                      const res = await api.post(`/quizzes/${q._id}/attempt`, { answers: q.questions.map((_, i) => answers[`${q._id}-${i}`] ?? -1) });
                      setMessage(t('Quiz submitted. Your score: {score}/{total}', { score: res.data.score, total: res.data.total }));
                    });
                  }}>
                    {q.questions.map((qq, qi) => (
                      <div key={qi}>
                        <p className="font-medium">{qi + 1}. {qq.question}</p>
                        {qq.options.map((op, oi) => (
                          <label key={oi} className="flex items-center gap-2 py-0.5">
                            <input type="radio" name={`${q._id}-${qi}`} required onChange={() => setAnswers((a) => ({ ...a, [`${q._id}-${qi}`]: oi }))} /> {op}
                          </label>
                        ))}
                      </div>
                    ))}
                    <button className="btn-primary">{t('Submit Quiz')}</button>
                  </form>
                ))}
            </div>
          ))}
          {(data.Quiz?.quizzes || []).length === 0 && <p className="text-slate-500">{t('No quizzes yet.')}</p>}
        </div>
      )}

      {courseId && tab === 'Marks' && (
        <div className="space-y-4">
          {isTeacher && (
            <form className="card grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/marks', { courseId, studentId: form.studentId, type: form.type || 'CT', title: form.title, obtained: form.obtained, total: form.total }), t('Marks published.')); }}>
              <h3 className="text-lg font-bold sm:col-span-2">{t('Publish marks')}</h3>
              <select className="input" required value={form.studentId || ''} onChange={(e) => set('studentId', e.target.value)}>
                <option value="">{t('-- Select student --')}</option>
                {students.map((s) => <option key={s._id || s.id} value={s._id || s.id}>{s.name} ({s.email})</option>)}
              </select>
              <select className="input" value={form.type || 'CT'} onChange={(e) => set('type', e.target.value)}>
                {['CT', 'Assignment', 'Midterm', 'Final', 'Quiz', 'Other'].map((type) => <option key={type} value={type}>{t(type)}</option>)}
              </select>
              <input className="input" placeholder={t('Title (e.g. CT-1)')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
              <div className="flex gap-2">
                <input className="input" type="number" min="0" placeholder="Obtained" required value={form.obtained || ''} onChange={(e) => set('obtained', e.target.value)} />
                <input className="input" type="number" min="1" placeholder={t('Total')} required value={form.total || ''} onChange={(e) => set('total', e.target.value)} />
              </div>
              <button className="btn-primary sm:col-span-2">{t('Publish Marks')}</button>
            </form>
          )}
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead><tr className="border-b text-slate-500"><th className="py-2">{t('Type')}</th><th>{t('Title')}</th>{isTeacher && <th>{t('Student')}</th>}<th>{t('Marks')}</th><th>{t('Date')}</th></tr></thead>
              <tbody>
                {(data.Marks?.marks || []).map((m) => (
                  <tr key={m._id} className="border-b last:border-0">
                    <td className="py-2">{m.type}</td><td>{m.title}</td>
                    {isTeacher && <td>{m.studentId?.name}</td>}
                    <td className="font-bold text-blue-800">{m.obtained}/{m.total}</td>
                    <td>{fmt(m.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(data.Marks?.marks || []).length === 0 && <p className="text-slate-500">{t('No marks published yet.')}</p>}
          </div>
        </div>
      )}

      {courseId && tab === 'Forum' && (
        <div className="space-y-4">
          <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/forum', { courseId, title: form.title, body: form.body }), t('Question posted.')); }}>
            <h3 className="text-lg font-bold">{t('Ask a question')}</h3>
            <input className="input" placeholder={t('Question title')} required value={form.title || ''} onChange={(e) => set('title', e.target.value)} />
            <textarea className="input" placeholder={t('Details...')} value={form.body || ''} onChange={(e) => set('body', e.target.value)} />
            <button className="btn-primary">{t('Post Question')}</button>
          </form>
          {(data.Forum?.posts || []).map((p) => (
            <div key={p._id} className="card space-y-2">
              <h4 className="font-bold">{p.title}</h4>
              <p className="text-sm text-slate-500">{p.authorName} ({p.authorRole}) · {fmt(p.createdAt)}</p>
              <p>{p.body}</p>
              <div className="space-y-1 border-t pt-2">
                {(p.replies || []).map((r, i) => <p key={i} className="text-sm"><b>{r.authorName} ({r.authorRole}):</b> {r.text}</p>)}
                <form className="flex gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); act(() => api.post(`/forum/${p._id}/replies`, { text: form[`r-${p._id}`] })); }}>
                  <input className="input" placeholder={t('Write a reply...')} required value={form[`r-${p._id}`] || ''} onChange={(e) => set(`r-${p._id}`, e.target.value)} />
                  <button className="btn-outline shrink-0">{t('Reply')}</button>
                </form>
              </div>
            </div>
          ))}
          {(data.Forum?.posts || []).length === 0 && <p className="text-slate-500">{t('No questions yet.')}</p>}
        </div>
      )}

      {courseId && tab === 'Feedback' && (
        <div className="space-y-4">
          {!isTeacher && (
            <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/feedback', { courseId, rating: form.rating || 5, comment: form.comment }), t('Thanks for your feedback.')); }}>
              <h3 className="text-lg font-bold">{t('Rate this course')}</h3>
              <select className="input max-w-xs" value={form.rating || data.Feedback?.myFeedback?.rating || 5} onChange={(e) => set('rating', e.target.value)}>
                {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{'★'.repeat(r)} ({r})</option>)}
              </select>
              <textarea className="input" placeholder={t('Your comment (anonymous for teacher)...')} value={form.comment || ''} onChange={(e) => set('comment', e.target.value)} />
              <button className="btn-primary">{t('Submit Feedback')}</button>
              {data.Feedback?.myFeedback && <p className="text-sm text-slate-500">{t('You already rated {rating}★ — submitting again updates it.', { rating: data.Feedback.myFeedback.rating })}</p>}
            </form>
          )}
          {isTeacher && data.Feedback && (
            <div className="card space-y-2">
              <h3 className="text-lg font-bold">{t('Student feedback (anonymous)')}</h3>
              <p>{t('Average rating:')} <b className="text-blue-800">{data.Feedback.average} ★</b> from {data.Feedback.count} student(s)</p>
              {(data.Feedback.comments || []).map((f, i) => (
                <p key={i} className="border-t pt-2 text-sm">{'★'.repeat(f.rating)} — {f.comment || '(no comment)'}</p>
              ))}
              {data.Feedback.count === 0 && <p className="text-slate-500">{t('No feedback yet.')}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
