import { addDays, dateKey, DAY_NAMES, parseDateKey } from './date';
import { normalizeRecipe, recipeKey, type CookProgress, type Recipe } from './recipes';
import { KEYS, readJSON, updateJSON, useStored } from './store';
import { useNow } from './use-now';

/**
 * Cook sessions and the cook history / streak (web: the cooking parts of
 * KitchenDataContext). Same keys and shapes: `flavourai_cooking_recipe`,
 * `flavourai_cook_progress`, `flavourai_cook_history`.
 */

export type CookSession = CookProgress & {
  /** Steps whose timer was already auto-started (so going back never restarts it). */
  timed?: number[];
  /** Steps whose timers ran out (they stay unlocked even if the timer is cleared). */
  cleared?: number[];
};

export type CookHistoryEntry = { key: string; name: string; emoji: string; calories: number | null; cookedAt: string };

const NO_HISTORY: CookHistoryEntry[] = [];
// Also the "meals cooked in total" on Me, so well above the web's 90.
const HISTORY_CAP = 1000;

export const useActiveRecipe = () => useStored<Recipe | null>(KEYS.activeRecipe, null);
export const useCookSession = () => useStored<CookSession | null>(KEYS.cookProgress, null);

export function updateCookSession(patch: Partial<CookSession>) {
  updateJSON<CookSession | null>(KEYS.cookProgress, null, (p) => ({ ...(p ?? ({} as CookSession)), ...patch }));
}

/** Every cook is kept (capped): de-duplicating by recipe would break yesterday's streak day. */
function recordCooked(recipe: Recipe) {
  const entry: CookHistoryEntry = { key: recipe.key, name: recipe.name, emoji: recipe.emoji, calories: recipe.calories, cookedAt: new Date().toISOString() };
  updateJSON<CookHistoryEntry[]>(KEYS.cookHistory, NO_HISTORY, (list) => [entry, ...(Array.isArray(list) ? list : [])].slice(0, HISTORY_CAP));
}

export function finishCooking() {
  const recipe = readJSON<Recipe | null>(KEYS.activeRecipe, null);
  if (recipe) recordCooked(normalizeRecipe(recipe));
  updateCookSession({ finishedAt: new Date().toISOString() });
}

/** A cook in progress, for "pick up where you left off", or null. */
export function useActiveCook() {
  const recipe = useActiveRecipe();
  const session = useCookSession();
  if (!recipe?.name || !session?.startedAt || session.finishedAt) return null;
  if (session.key && session.key !== recipeKey(recipe)) return null;
  const total = recipe.steps?.length || session.total || 0;
  const done = Array.isArray(session.done) ? session.done.length : 0;
  return { recipe, step: Math.min((session.step || 0) + 1, total || 1), total, pct: total ? done / total : 0 };
}

export const useCookHistory = (): CookHistoryEntry[] => {
  const v = useStored<CookHistoryEntry[]>(KEYS.cookHistory, NO_HISTORY);
  return Array.isArray(v) ? v : NO_HISTORY;
};

/** Consecutive cooking days ending today (or yesterday), plus a Mon-first 7-day strip. */
export function streakFrom(history: CookHistoryEntry[], today: string) {
  const days = new Set(history.map((h) => dateKey(new Date(h.cookedAt))));
  let count = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    return { key, cooked: days.has(key), label: DAY_NAMES[(parseDateKey(key).getDay() + 6) % 7].slice(0, 1) };
  });
  return { count, thisWeek: week.filter((d) => d.cooked).length, week };
}

export function useStreak() {
  const history = useCookHistory();
  const today = dateKey(new Date(useNow(60_000)));
  return { ...streakFrom(history, today), total: history.length };
}
