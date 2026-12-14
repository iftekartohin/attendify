import { useLanguage } from '../context/LanguageContext';

export default function CoursePicker({ courses, courseId, setCourseId, label = 'Select course' }) {
  const { t } = useLanguage();
  return (
    <div className="card">
      <label className="mb-1 block font-medium">{t(label)}</label>
      <select className="input max-w-md" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
        <option value="">{t('-- Select course --')}</option>
        {courses.map((c) => (
          <option key={c._id} value={c._id}>{c.courseCode} — {c.courseName}</option>
        ))}
      </select>
      {courses.length === 0 && <p className="mt-2 text-sm text-slate-500">{t('No course yet. Create/enroll in a course first.')}</p>}
    </div>
  );
}
