import { uid } from './recipes';
import { KEYS, updateJSON, useStored } from './store';

/**
 * The calorie log (web: the calorie parts of KitchenDataContext), stored under
 * `flavourai_calories` as `{ "YYYY-MM-DD": entry[] }` with the same entry shape.
 * The daily goal is `settings.dailyCalorieGoal`.
 */

export type CalorieEntry = {
  id: string;
  name: string;
  calories: number;
  portion: string;
  /** Local time it was logged, e.g. "08:30". */
  time: string;
  /** Set when it came from ticking off a planned meal. */
  mealId?: string;
};

export type CalorieLog = Record<string, CalorieEntry[]>;

const NO_LOG: CalorieLog = {};
const NO_ENTRIES: CalorieEntry[] = [];

const asLog = (v: unknown): CalorieLog => (v && typeof v === 'object' && !Array.isArray(v) ? (v as CalorieLog) : NO_LOG);
const edit = (fn: (log: CalorieLog) => CalorieLog) => updateJSON<CalorieLog>(KEYS.calories, NO_LOG, (log) => fn({ ...asLog(log) }));

export const useCalorieLog = (): CalorieLog => asLog(useStored<CalorieLog>(KEYS.calories, NO_LOG));

export const entriesFor = (log: CalorieLog, day: string): CalorieEntry[] => (Array.isArray(log[day]) ? log[day] : NO_ENTRIES);
export const totalFor = (log: CalorieLog, day: string) => entriesFor(log, day).reduce((sum, e) => sum + (Number(e.calories) || 0), 0);

/** Foods logged before, newest first, one per name — for logging them again. */
export function recentFoods(log: CalorieLog, limit = 6): CalorieEntry[] {
  const seen = new Set<string>();
  const foods: CalorieEntry[] = [];
  for (const day of Object.keys(log).sort().reverse()) {
    for (const e of [...entriesFor(log, day)].reverse()) {
      const key = String(e?.name ?? '').trim().toLowerCase();
      if (!key || seen.has(key) || !(Number(e.calories) > 0)) continue;
      seen.add(key);
      foods.push(e);
      if (foods.length >= limit) return foods;
    }
  }
  return foods;
}

const clean = (n: unknown) => Math.max(0, Math.round(Number(n) || 0));

export function addCalorieEntry(entry: { name: string; calories: number; portion?: string; mealId?: string }, day: string): CalorieEntry {
  const item: CalorieEntry = {
    id: uid(),
    name: String(entry.name || 'Food').trim(),
    calories: clean(entry.calories),
    portion: entry.portion?.trim() || '1 serving',
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    ...(entry.mealId ? { mealId: entry.mealId } : {}),
  };
  edit((log) => ({ ...log, [day]: [...entriesFor(log, day), item] }));
  return item;
}

export function updateCalorieEntry(day: string, id: string, patch: Partial<Pick<CalorieEntry, 'name' | 'calories' | 'portion'>>) {
  edit((log) => ({
    ...log,
    [day]: entriesFor(log, day).map((e) =>
      e.id === id
        ? {
            ...e,
            ...(patch.name !== undefined ? { name: patch.name.trim() || e.name } : {}),
            ...(patch.calories !== undefined ? { calories: clean(patch.calories) } : {}),
            ...(patch.portion !== undefined ? { portion: patch.portion.trim() || '1 serving' } : {}),
          }
        : e,
    ),
  }));
}

/** Removes an entry; returns it (and its position) so it can be put back. */
export function removeCalorieEntry(day: string, id: string): { entry: CalorieEntry; index: number } | null {
  let removed: { entry: CalorieEntry; index: number } | null = null;
  edit((log) => {
    const list = entriesFor(log, day);
    const index = list.findIndex((e) => e.id === id);
    if (index < 0) return log;
    removed = { entry: list[index], index };
    const kept = list.filter((e) => e.id !== id);
    if (kept.length) log[day] = kept;
    else delete log[day];
    return log;
  });
  return removed;
}

/** Undo for `removeCalorieEntry`. */
export function restoreCalorieEntry(day: string, entry: CalorieEntry, index: number) {
  edit((log) => {
    const list = [...entriesFor(log, day)];
    list.splice(Math.min(index, list.length), 0, entry);
    return { ...log, [day]: list };
  });
}

/* ── Entries logged by ticking off a planned meal ─────────────────────── */

/** Takes a planned meal's calories back out of the log; returns what was removed. */
export function removeMealEntries(day: string, mealId: string): CalorieEntry[] {
  let removed: CalorieEntry[] = [];
  edit((log) => {
    const list = entriesFor(log, day);
    removed = list.filter((e) => e.mealId === mealId);
    if (!removed.length) return log;
    const kept = list.filter((e) => e.mealId !== mealId);
    if (kept.length) log[day] = kept;
    else delete log[day];
    return log;
  });
  return removed;
}

/** Renaming or re-counting a ticked meal changes its log entry too. */
export function updateMealEntries(day: string, mealId: string, patch: { name?: string; calories?: number }) {
  edit((log) => {
    const list = entriesFor(log, day);
    if (!list.some((e) => e.mealId === mealId)) return log;
    return { ...log, [day]: list.map((e) => (e.mealId === mealId ? { ...e, ...patch } : e)) };
  });
}

/** One-tap foods (same as the web). */
export const QUICK_FOODS = [
  { name: 'Apple', emoji: '🍎', calories: 95 },
  { name: 'Banana', emoji: '🍌', calories: 105 },
  { name: 'Coffee', emoji: '☕', calories: 5 },
  { name: 'Egg', emoji: '🥚', calories: 78 },
  { name: 'Rice bowl', emoji: '🍚', calories: 206 },
  { name: 'Chicken', emoji: '🍗', calories: 165 },
  { name: 'Salad', emoji: '🥗', calories: 150 },
  { name: 'Milk', emoji: '🥛', calories: 149 },
];

export const GOAL_PRESETS = [1500, 1800, 2000, 2200, 2500];
export const GOAL_MIN = 800;
export const GOAL_MAX = 6000;
