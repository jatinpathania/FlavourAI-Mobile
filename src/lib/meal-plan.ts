import { addCalorieEntry, removeMealEntries, restoreCalorieEntry, updateMealEntries } from './calories';
import { dateKey } from './date';
import { recipeKey, saveRecipe, uid, type Recipe } from './recipes';
import { KEYS, readJSON, updateJSON, useStored } from './store';

/**
 * The meal plan (web: the meal-plan parts of KitchenDataContext), stored under
 * `flavourai_mealplan_v2` as `{ "YYYY-MM-DD": { Breakfast: meal[], … } }`.
 * Ticking a meal off logs its calories; unticking or removing it takes them back out.
 */

export const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Snack', 'Dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];
export const SLOT_EMOJI: Record<MealSlot, string> = { Breakfast: '🌅', Lunch: '☀️', Snack: '🍿', Dinner: '🌙' };

export type PlannedMeal = {
  id: string;
  name: string;
  emoji: string;
  calories: number | null;
  recipeKey: string;
  completed: boolean;
  /** Week planner: the vegetables it uses. */
  uses?: string[];
  source?: string;
};
export type DayPlan = Partial<Record<MealSlot, PlannedMeal[]>>;
export type MealPlan = Record<string, DayPlan>;

/** Anything meal-like: a typed label ("Oats (320 kcal)"), an AI dish, a recipe. */
export type MealInput =
  | string
  | { name: string; emoji?: string; calories?: number | string | null; recipeKey?: string; uses?: string[]; source?: string };

const NO_PLAN: MealPlan = {};
const NO_DAY: DayPlan = {};
const NO_MEALS: PlannedMeal[] = [];

const isObject = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
const asPlan = (v: unknown): MealPlan => (isObject(v) ? (v as MealPlan) : NO_PLAN);
const readPlan = () => asPlan(readJSON<MealPlan>(KEYS.mealPlan, NO_PLAN));

export const isMealSlot = (v: unknown): v is MealSlot => (MEAL_SLOTS as readonly unknown[]).includes(v);

/* ── Reading ──────────────────────────────────────────────────────────── */

/** The plan as it is now, outside React. */
export const getMealPlan = (): MealPlan => readPlan();

export const useMealPlan = (): MealPlan => asPlan(useStored<MealPlan>(KEYS.mealPlan, NO_PLAN));

export const dayPlan = (plan: MealPlan, day: string): DayPlan => (isObject(plan[day]) ? plan[day] : NO_DAY);
export const slotMeals = (day: DayPlan, slot: MealSlot): PlannedMeal[] => {
  const list = day[slot];
  return Array.isArray(list) ? list : NO_MEALS;
};
export const dayMeals = (day: DayPlan): PlannedMeal[] => MEAL_SLOTS.flatMap((slot) => slotMeals(day, slot));
export const dayCalories = (day: DayPlan): number => dayMeals(day).reduce((sum, m) => sum + (m.calories || 0), 0);

/* ── Shaping ──────────────────────────────────────────────────────────── */

/** "🍝 Pasta Carbonara (520 kcal)" → { emoji, name, calories } */
export function parseMealLabel(label: string): { name: string; emoji: string; calories: number | null } {
  let name = label.trim();
  let emoji = '';
  const em = name.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u);
  if (em) {
    emoji = em[1];
    name = name.slice(em[0].length);
  }
  let calories: number | null = null;
  const kc = name.match(/\s*\((\d+)\s*kcal\)\s*$/i);
  if (kc) {
    calories = parseInt(kc[1], 10);
    name = name.slice(0, kc.index);
  }
  return { name: name.trim(), emoji, calories };
}

const cleanCalories = (v: unknown): number | null => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : null;
};

function toMeal(input: MealInput): PlannedMeal {
  const raw = typeof input === 'string' ? { name: input } : input;
  const label = parseMealLabel(String(raw.name || ''));
  const name = (label.name || 'Meal').slice(0, 80);
  return {
    id: uid(),
    name,
    emoji: raw.emoji || label.emoji,
    calories: cleanCalories(raw.calories) ?? cleanCalories(label.calories),
    recipeKey: raw.recipeKey || recipeKey(name),
    completed: false,
    ...(raw.uses?.length ? { uses: raw.uses.slice(0, 8).map((u) => String(u).slice(0, 40)) } : {}),
    ...(raw.source ? { source: raw.source.slice(0, 20) } : {}),
  };
}

/* ── Writing ──────────────────────────────────────────────────────────── */

const withDay = (plan: MealPlan, key: string, day: DayPlan): MealPlan => {
  const next = { ...plan };
  if (dayMeals(day).length) next[key] = day;
  else delete next[key];
  return next;
};

const editSlot = (key: string, slot: MealSlot, fn: (meals: PlannedMeal[]) => PlannedMeal[]) =>
  updateJSON<MealPlan>(KEYS.mealPlan, NO_PLAN, (stored) => {
    const plan = asPlan(stored);
    const day = dayPlan(plan, key);
    return withDay(plan, key, { ...day, [slot]: fn(slotMeals(day, slot)) });
  });

export function addMeal(key: string, slot: MealSlot, input: MealInput): PlannedMeal {
  const meal = toMeal(input);
  editSlot(key, slot, (meals) => [...meals, meal]);
  return meal;
}

/**
 * Write AI plans: `byDay` is `{ date: { slot: dish } }`. Only empty slots are filled, checked against
 * the plan as it is now, so nothing planned while the AI was thinking is lost. With `overwrite`,
 * planned slots are replaced and calories logged for the meals they held are taken back out.
 * Returns how many meals were placed.
 */
export function fillDays(byDay: Record<string, Record<string, MealInput | null | undefined>>, { overwrite = false } = {}): number {
  let placed = 0;
  const replaced: { key: string; id: string }[] = [];
  updateJSON<MealPlan>(KEYS.mealPlan, NO_PLAN, (stored) => {
    let plan = asPlan(stored);
    for (const [key, slots] of Object.entries(byDay)) {
      const day = { ...dayPlan(plan, key) };
      for (const [slot, dish] of Object.entries(slots)) {
        if (!isMealSlot(slot) || !dish) continue;
        const existing = slotMeals(day, slot);
        if (existing.length && !overwrite) continue;
        existing.forEach((m) => replaced.push({ key, id: m.id }));
        day[slot] = [toMeal(dish)];
        placed++;
      }
      plan = withDay(plan, key, day);
    }
    return plan;
  });
  replaced.forEach((r) => removeMealEntries(r.key, r.id));
  return placed;
}

/** Rename a meal or change its calories (blank = unknown); a ticked meal's log entry follows. */
export function updateMeal(key: string, slot: MealSlot, id: string, patch: { name: string; calories: number | string | null }) {
  const name = patch.name.trim().slice(0, 80);
  if (!name) return;
  const calories = cleanCalories(patch.calories);
  const before = slotMeals(dayPlan(readPlan(), key), slot).find((m) => m.id === id);
  if (!before) return;

  editSlot(key, slot, (meals) =>
    meals.map((m) => (m.id === id ? { ...m, name, calories, recipeKey: name === m.name ? m.recipeKey : recipeKey(name) } : m)),
  );
  if (!before.completed) return;
  if (!calories) removeMealEntries(key, id);
  else if (before.calories) updateMealEntries(key, id, { name, calories });
  // It had no calories until now, so nothing is logged yet.
  else addCalorieEntry({ name, calories, portion: slot, mealId: id }, key);
}

/** Removes a meal and any calories it logged. Returns an undo, or null if it was already gone. */
export function removeMeal(key: string, slot: MealSlot, id: string): (() => void) | null {
  const index = slotMeals(dayPlan(readPlan(), key), slot).findIndex((m) => m.id === id);
  if (index < 0) return null;
  const meal = slotMeals(dayPlan(readPlan(), key), slot)[index];
  editSlot(key, slot, (meals) => meals.filter((m) => m.id !== id));
  const logged = removeMealEntries(key, id);
  return () => {
    editSlot(key, slot, (meals) => (meals.some((m) => m.id === id) ? meals : [...meals.slice(0, index), meal, ...meals.slice(index)]));
    logged.forEach((entry) => restoreCalorieEntry(key, entry, Infinity));
  };
}

/** Tick / untick. Returns the new state, or null when the meal is gone. */
export function toggleMeal(key: string, slot: MealSlot, id: string): boolean | null {
  const meal = slotMeals(dayPlan(readPlan(), key), slot).find((m) => m.id === id);
  if (!meal) return null;
  const completed = !meal.completed;
  editSlot(key, slot, (meals) => meals.map((m) => (m.id === id ? { ...m, completed } : m)));
  if (!completed) removeMealEntries(key, id);
  else if (meal.calories) addCalorieEntry({ name: meal.name, calories: meal.calories, portion: slot, mealId: id }, key);
  return completed;
}

/* ── Recipes ↔ plan ───────────────────────────────────────────────────── */

/** What someone is most likely cooking at this hour. */
export const mealSlotNow = (d = new Date()): MealSlot => {
  const h = d.getHours();
  return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 18 ? 'Snack' : 'Dinner';
};

export const slotForRecipe = (recipe: Recipe): MealSlot =>
  MEAL_SLOTS.find((s) => s.toLowerCase() === recipe.category) ?? mealSlotNow();

/** Put a recipe on the plan, saving this version to the library: the meal opens it, and its ingredients get shopped for. */
export function planRecipe(raw: Recipe, key: string = dateKey(), slot: MealSlot = slotForRecipe(raw)): PlannedMeal {
  const { recipe } = saveRecipe(raw, { overwrite: true });
  return addMeal(key, slot, { name: recipe.name, emoji: recipe.emoji, calories: recipe.calories, recipeKey: recipe.key });
}

/** The saved recipe for a meal: by key, else a loose name match for meals typed by hand. */
export function recipeForMeal(meal: PlannedMeal, recipes: Recipe[]): Recipe | null {
  const lower = meal.name.toLowerCase();
  return (
    recipes.find((r) => (r.key || recipeKey(r)) === meal.recipeKey) ??
    recipes.find((r) => {
      const n = String(r.name || '').toLowerCase();
      return n !== '' && (lower.includes(n) || n.includes(lower));
    }) ??
    null
  );
}

/** Every ingredient of the saved recipes planned on `keys`. */
export function ingredientsForDays(plan: MealPlan, keys: string[], recipes: Recipe[]): { ingredients: string[]; meals: number; matched: number } {
  const meals = keys.flatMap((k) => dayMeals(dayPlan(plan, k)));
  const matches = meals.map((m) => recipeForMeal(m, recipes)).filter((r): r is Recipe => r !== null);
  return { ingredients: matches.flatMap((r) => (Array.isArray(r.ingredients) ? r.ingredients : [])), meals: meals.length, matched: matches.length };
}
