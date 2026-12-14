// Weighted period attendance helpers.
//
// Class pattern (sir's instruction): a 3-credit course meets 2 days a
// week — one day has 2 periods, the other day 1 period; sometimes all 3
// periods run on the same day. The teacher starts ONE QR session per
// class day and selects "Periods today" (1, 2 or 3); that weight is the
// session's periodCount. One student scan creates one attendance record
// credited with the full weight (periodsCredited = periodCount), and
//   percentage = sum(periodsCredited) / sum(periodCount of sessions) x 100
// e.g. present only on the 2-period day of a 2+1 week = 2/3 = 66.7%.
// "Late" counts as present (the convention already used in reports).

const DAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const MAX_PERIODS_PER_DAY = 3;

// Today's date in Bangladesh time as YYYY-MM-DD (the server may run in
// UTC, but a class day is a local day).
const todayKey = (now = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(now);

const isValidDateKey = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const periodLabel = (periodCount) => (periodCount === 1 ? '1 period' : `${periodCount} periods`);

// Validate/normalise a course schedule pattern:
// [{ day: 'Sunday', periods: 2, startTime: '10:00' }, { day: 'Tuesday', periods: 1 }]
// Returns { pattern } or { error }.
const validateSchedulePattern = (input) => {
  if (input === undefined) return { pattern: undefined };
  if (!Array.isArray(input) || input.length > 7) {
    return { error: 'schedulePattern must be a list of at most 7 day entries.' };
  }
  const seenDays = new Set();
  const pattern = [];
  for (const entry of input) {
    if (!entry || !DAYS.includes(entry.day)) {
      return { error: `schedulePattern day must be one of: ${DAYS.join(', ')}.` };
    }
    if (seenDays.has(entry.day)) {
      return { error: `schedulePattern has ${entry.day} twice. Combine it into one entry.` };
    }
    seenDays.add(entry.day);
    const periods = Number(entry.periods);
    if (!Number.isInteger(periods) || periods < 1 || periods > MAX_PERIODS_PER_DAY) {
      return { error: 'Periods per day must be 1, 2 or 3.' };
    }
    pattern.push({
      day: entry.day,
      periods,
      startTime: entry.startTime ? String(entry.startTime).trim().slice(0, 20) : '',
    });
  }
  return { pattern };
};

// Periods expected in a normal week: from the pattern when set,
// otherwise the credit hours (3 credits = 3 periods/week).
const expectedPeriodsPerWeek = (course) => {
  const pattern = course?.schedulePattern || [];
  if (pattern.length) return pattern.reduce((sum, e) => sum + (e.periods || 0), 0);
  return course?.creditHours || 3;
};

// How many periods the pattern schedules on a given weekday name
// (0 when the course does not meet that day / no pattern is set).
const patternPeriodsForDay = (course, dayName) => {
  const entry = (course?.schedulePattern || []).find((e) => e.day === dayName);
  return entry ? entry.periods : 0;
};

const dayNameForDateKey = (dateKey) => DAYS[
  // dateKey is a local calendar date; read its weekday in UTC to avoid
  // the server timezone shifting it to the previous/next day.
  (new Date(`${dateKey}T12:00:00Z`).getUTCDay() + 1) % 7
];

module.exports = {
  DAYS,
  MAX_PERIODS_PER_DAY,
  todayKey,
  isValidDateKey,
  periodLabel,
  validateSchedulePattern,
  expectedPeriodsPerWeek,
  patternPeriodsForDay,
  dayNameForDateKey,
};
