/**
 * Local-calendar date helpers (port of the web's `lib/date.js`).
 * `toISOString().split('T')[0]` is the UTC date — in India still "yesterday" until 05:30 —
 * so everything keyed by day (calorie log, streaks, meal plan) goes through these.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** Date → "YYYY-MM-DD" in local time. */
export const dateKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "YYYY-MM-DD" → Date at local noon (noon dodges DST edges when adding days). */
export const parseDateKey = (key: string) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
};

export const addDays = (key: string, n: number) => {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const dayName = (key: string) => DAY_NAMES[(parseDateKey(key).getDay() + 6) % 7];

/** Monday of the week containing `key`. */
export const startOfWeek = (key: string) => addDays(key, -((parseDateKey(key).getDay() + 6) % 7));

/** The seven date keys (Mon→Sun) of the week containing `key`. */
export const weekOf = (key: string): string[] => {
  const monday = startOfWeek(key);
  return DAY_NAMES.map((_, i) => addDays(monday, i));
};

/** "Today", "Yesterday", or "Mon, Dec 15". */
export function dayLabel(key: string, today: string): string {
  if (key === today) return 'Today';
  if (key === addDays(today, -1)) return 'Yesterday';
  if (key === addDays(today, 1)) return 'Tomorrow';
  return parseDateKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
