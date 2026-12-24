import { useSyncExternalStore } from 'react';

import { kv } from './kv';

/**
 * Typed JSON store for everything the app keeps on the device.
 *
 * Mirrors the web's `lib/store/local.js`: same key names and the same JSON
 * shapes, so a later cloud sync can map them 1:1. Values are cached in memory
 * after the first read, so `useStored` re-renders only when a key is written.
 */
export const KEYS = {
  // Kitchen data — identical to the web's KEYS.
  recipes: 'flavourai_recipes',
  favourites: 'flavourai_favourites',
  shopping: 'flavourai_shopping',
  settings: 'flavourai_settings',
  cookHistory: 'flavourai_cook_history',
  calories: 'flavourai_calories',
  calorieGoal: 'flavourai_calorie_goal',
  mealPlan: 'flavourai_mealplan_v2',
  activeRecipe: 'flavourai_cooking_recipe',
  cookProgress: 'flavourai_cook_progress',
  timers: 'flavourai_timers',
  pantry: 'flavourai_pantry',

  // App state — same names as the web where it has one.
  /** 'dark' | 'light' */
  theme: 'kitchen-theme',
  /** 'user' | 'guest'; absent before the first sign-in or "continue as guest". */
  authType: 'authType',
  /** AI prompts a guest has used (mirror of the server's cookie count). */
  guestPrompts: 'flavour:guest-prompts',
  /** Chat transcript. Per person: cleared on sign-out. */
  chat: 'flavour:chat',
  /** Mobile only: true once the first-run setup was finished or skipped on this phone. */
  onboarded: 'flavour:onboarded',
  /** Mobile only: the signed-in user's profile, so the app starts offline. The token lives in SecureStore. */
  user: 'flavourai_user',
} as const;

export type StoreKey = (typeof KEYS)[keyof typeof KEYS];

// Parsed values by key. `null` = known to be absent. Missing = not read yet.
const cache = new Map<StoreKey, unknown>();
const listeners = new Map<StoreKey, Set<() => void>>();

// Writes go to disk one at a time, in order, so a slow write can't land after a newer one.
let writes: Promise<void> = Promise.resolve();
const persist = (key: StoreKey, task: () => Promise<void>) => {
  writes = writes.then(task).catch((error) => console.warn(`[store] could not save "${key}"`, error));
};

const notify = (key: StoreKey) => listeners.get(key)?.forEach((listener) => listener());

/**
 * Read a key. Returns `fallback` when the key is missing or holds invalid JSON.
 * With `useStored`, `fallback` must be a stable reference (a module constant), not a new `[]` each render.
 */
export function readJSON<T>(key: StoreKey, fallback: T): T {
  if (!cache.has(key)) {
    let value: unknown = null;
    try {
      const raw = kv.getSync(key);
      if (raw !== null) value = JSON.parse(raw);
    } catch {
      // unreadable or hand-edited into invalid JSON: treat as missing
    }
    cache.set(key, value ?? null);
  }
  return (cache.get(key) ?? fallback) as T;
}

export function writeJSON<T>(key: StoreKey, value: T): void {
  if (value === undefined || value === null) {
    removeKey(key);
    return;
  }
  let raw: string;
  try {
    raw = JSON.stringify(value);
  } catch (error) {
    console.warn(`[store] "${key}" is not serialisable`, error);
    return;
  }
  cache.set(key, value);
  notify(key);
  persist(key, () => kv.set(key, raw));
}

/** Read-modify-write against the latest value. */
export function updateJSON<T>(key: StoreKey, fallback: T, updater: (current: T) => T): T {
  const next = updater(readJSON(key, fallback));
  writeJSON(key, next);
  return next;
}

export function removeKey(key: StoreKey): void {
  cache.set(key, null);
  notify(key);
  persist(key, () => kv.remove(key));
}

export function subscribe(key: StoreKey, listener: () => void): () => void {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

/** Subscribe a component to one key. `fallback` must be a stable reference. */
export function useStored<T>(key: StoreKey, fallback: T): T {
  return useSyncExternalStore(
    (listener) => subscribe(key, listener),
    () => readJSON(key, fallback),
    () => fallback,
  );
}
