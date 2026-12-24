import type { UnitSystem } from './recipe-parse';
import { KEYS, readJSON, updateJSON, useStored } from './store';

/**
 * Kitchen settings, stored under the web's `flavourai_settings` key with the
 * same shape and defaults (web: `DEFAULT_SETTINGS` in KitchenDataContext).
 * Edited on the Settings screen (`/settings`).
 */

export type Diet = 'none' | 'vegetarian' | 'vegan' | 'pescatarian' | 'keto' | 'high-protein';
export type Skill = 'beginner' | 'intermediate' | 'confident';

export type Settings = {
  dailyCalorieGoal: number;
  diet: Diet;
  skill: Skill;
  units: UnitSystem;
  /** Minutes; 0 = no limit (the server ignores it). */
  maxCookTime: number;
  avoid: string[];
  /** Cook mode starts a step's timer by itself when you reach that step. */
  autoStepTimers: boolean;
  /** Mobile only: a notification at each meal time when something is planned (`meal-reminders.ts`). */
  mealReminders: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  dailyCalorieGoal: 2000,
  diet: 'none',
  skill: 'intermediate',
  units: 'metric',
  maxCookTime: 60,
  avoid: [],
  autoStepTimers: true,
  mealReminders: false,
};

const merge = (stored: Partial<Settings> | null): Settings =>
  stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...DEFAULT_SETTINGS, ...stored } : DEFAULT_SETTINGS;

export const readSettings = (): Settings => merge(readJSON<Partial<Settings> | null>(KEYS.settings, null));

export function useSettings(): Settings {
  return merge(useStored<Partial<Settings> | null>(KEYS.settings, null));
}

export function updateSettings(patch: Partial<Settings>): void {
  updateJSON<Partial<Settings> | null>(KEYS.settings, null, (s) => ({ ...merge(s), ...patch }));
}

export const DIETS: { id: Diet; label: string; emoji: string }[] = [
  { id: 'none', label: 'No restriction', emoji: '🍽️' },
  { id: 'vegetarian', label: 'Vegetarian', emoji: '🥗' },
  { id: 'vegan', label: 'Vegan', emoji: '🌱' },
  { id: 'pescatarian', label: 'Pescatarian', emoji: '🐟' },
  { id: 'keto', label: 'Keto', emoji: '🥑' },
  { id: 'high-protein', label: 'High protein', emoji: '💪' },
];

export const SKILLS: { id: Skill; label: string; hint: string }[] = [
  { id: 'beginner', label: 'Beginner', hint: 'Extra detail in every step' },
  { id: 'intermediate', label: 'Intermediate', hint: 'Balanced instructions' },
  { id: 'confident', label: 'Confident', hint: 'Short, to the point' },
];

/** Choices for "longest cook time"; 0 = no limit. */
export const COOK_TIMES: { minutes: number; label: string }[] = [
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 45, label: '45 min' },
  { minutes: 60, label: '1 hour' },
  { minutes: 90, label: '1½ hours' },
  { minutes: 0, label: 'No limit' },
];

export const ALLERGENS = ['Peanuts', 'Tree nuts', 'Dairy', 'Eggs', 'Gluten', 'Shellfish', 'Soy', 'Sesame'];
/** The server only passes the first 12 foods to the AI, each cut to 30 characters, so never store more than it will use. */
export const MAX_AVOID = 12;
export const AVOID_MAX_LENGTH = 30;

/** What every AI call sends as `preferences`, so a vegan is never offered carbonara. Undefined until settings are saved (as on the web). */
export type AiPreferences = Pick<Settings, 'diet' | 'avoid' | 'skill' | 'units' | 'maxCookTime'>;

export function aiPreferences(): AiPreferences | undefined {
  const stored = readJSON<Partial<Settings> | null>(KEYS.settings, null);
  if (!stored) return undefined;
  const s = merge(stored);
  return { diet: s.diet, avoid: s.avoid, skill: s.skill, units: s.units, maxCookTime: s.maxCookTime };
}
