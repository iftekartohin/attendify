// Student identification shown together everywhere a teacher needs it:
// Student ID + name + email. Empty student ID shows an em dash.
export const studentIdLabel = (student) => student?.studentId || '—';
export const studentOptionLabel = (student) => (
  `${studentIdLabel(student)} — ${student?.name || ''} (${student?.email || ''})`
);

export default function StudentIdentity({ student, prefix = '' }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {prefix && <span>{prefix}</span>}
      <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-xs font-bold text-teal-800">
        {studentIdLabel(student)}
      </span>
      <b>{student?.name || '—'}</b>
      <span className="text-slate-500">{student?.email || '—'}</span>
    </span>
  );
}
