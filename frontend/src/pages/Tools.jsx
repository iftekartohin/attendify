import { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

const GRADES = [
  ['A+', 4.0], ['A', 3.75], ['A-', 3.5], ['B+', 3.25], ['B', 3.0],
  ['B-', 2.75], ['C+', 2.5], ['C', 2.25], ['D', 2.0], ['F', 0],
];

export default function Tools() {
  const { t } = useLanguage();
  const [rows, setRows] = useState([{ course: '', credit: 3, grade: 4.0 }]);
  const [prevCgpa, setPrevCgpa] = useState('');
  const [prevCredits, setPrevCredits] = useState('');

  const totalCredits = rows.reduce((s, r) => s + (Number(r.credit) || 0), 0);
  const points = rows.reduce((s, r) => s + (Number(r.credit) || 0) * Number(r.grade), 0);
  const sgpa = totalCredits ? points / totalCredits : 0;
  const pc = Number(prevCredits) || 0;
  const cgpa = pc + totalCredits > 0
    ? ((Number(prevCgpa) || 0) * pc + points) / (pc + totalCredits)
    : sgpa;

  const update = (i, k, v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-blue-900">{t('Student Tools')}</h2>
      <div className="card space-y-4">
        <h3 className="text-xl font-bold">{t('CGPA Calculator')}</h3>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex flex-wrap gap-2">
              <input className="input flex-1" placeholder={t('Course name / code')} value={r.course} onChange={(e) => update(i, 'course', e.target.value)} />
              <input className="input w-28" type="number" min="0" step="0.5" placeholder={t('Credit')} value={r.credit} onChange={(e) => update(i, 'credit', e.target.value)} />
              <select className="input w-32" value={r.grade} onChange={(e) => update(i, 'grade', e.target.value)}>
                {GRADES.map(([label, point]) => <option key={label} value={point}>{label} ({point})</option>)}
              </select>
              <button className="btn-danger px-3" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
        </div>
        <button className="btn-outline" onClick={() => setRows((rs) => [...rs, { course: '', credit: 3, grade: 4.0 }])}>{t('+ Add Course')}</button>

        <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
          <label className="text-sm font-medium">{t('Previous CGPA (optional)')}
            <input className="input mt-1" type="number" step="0.01" min="0" max="4" value={prevCgpa} onChange={(e) => setPrevCgpa(e.target.value)} />
          </label>
          <label className="text-sm font-medium">{t('Previous completed credits')}
            <input className="input mt-1" type="number" min="0" value={prevCredits} onChange={(e) => setPrevCredits(e.target.value)} />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-blue-50 p-4 text-center">
            <p className="text-sm text-slate-500">{t('Semester credits')}</p>
            <p className="text-3xl font-bold text-blue-800">{totalCredits}</p>
          </div>
          <div className="rounded-xl bg-blue-50 p-4 text-center">
            <p className="text-sm text-slate-500">{t('SGPA (this semester)')}</p>
            <p className="text-3xl font-bold text-blue-800">{sgpa.toFixed(2)}</p>
          </div>
          <div className="rounded-xl bg-green-50 p-4 text-center">
            <p className="text-sm text-slate-500">{t('CGPA (overall)')}</p>
            <p className="text-3xl font-bold text-green-700">{cgpa.toFixed(2)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
