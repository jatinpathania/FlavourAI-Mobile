import { useEffect, useSyncExternalStore } from 'react';

import { recipePhotoApi } from './chat-api';
import { readRecipes, recipeKey, updateRecipe, useRecipes, type Recipe } from './recipes';

/**
 * Real dish photos for saved recipes, found in the background
 * (GET /api/recipes/photo) and cached on the recipe as `image`, so they show
 * everywhere from then on. Port of the web's `lib/recipe/useRecipePhotos.js`:
 *
 *  - a few dishes are looked up at once;
 *  - a dish with no usable photo is marked `photoCheckedAt` and skipped for a week;
 *  - if the server says the day's searches are used up, nothing more is asked this session.
 */

const RETRY_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
const PARALLEL = 4;

const inFlight = new Set<string>();
let pausedForSession = false;

// Keys being looked up right now, for a loading shimmer instead of the emoji.
let pending: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();
const markPending = (key: string, on: boolean) => {
  const next = new Set(pending);
  if (on) next.add(key);
  else next.delete(key);
  pending = next;
  listeners.forEach((listener) => listener());
};

const keyOf = (r: Recipe) => r.key || recipeKey(r);

const needsPhoto = (r: Recipe, now: number) =>
  !!r && !r.image && !!keyOf(r) && !(r.photoCheckedAt && now - r.photoCheckedAt < RETRY_AFTER_MS);

async function lookUp(recipe: Recipe) {
  const key = keyOf(recipe);
  try {
    const res = await recipePhotoApi.find(recipe.name);
    if (res.url) updateRecipe(key, { image: res.url });
    else if (res.reason === 'NOT_FOUND') updateRecipe(key, { photoCheckedAt: Date.now() });
    else if (res.reason) pausedForSession = true;
  } catch {
    // Offline or a server hiccup: leave it for next time.
  } finally {
    inFlight.delete(key);
    markPending(key, false);
  }
}

async function lookUpMissing(recipes: Recipe[]): Promise<void> {
  if (pausedForSession) return;
  const now = Date.now();
  const seen = new Set<string>();
  const queue = recipes.filter((r) => {
    const key = keyOf(r);
    if (!needsPhoto(r, now) || inFlight.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!queue.length) return;

  // Claimed up front, so a re-run while these work can't start the same dishes again.
  queue.forEach((r) => {
    inFlight.add(keyOf(r));
    markPending(keyOf(r), true);
  });

  const worker = async () => {
    while (queue.length && !pausedForSession) await lookUp(queue.shift()!);
    // Paused mid-way: release the rest for a later session.
    while (queue.length) {
      const key = keyOf(queue.shift()!);
      inFlight.delete(key);
      markPending(key, false);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, worker));
}

/** Pull-to-refresh: try again for photos that failed, or that the server was too busy for. */
export function refreshRecipePhotos(): Promise<void> {
  pausedForSession = false;
  return lookUpMissing(readRecipes());
}

/** Mount once inside the app: finds photos for any saved recipe that lacks one. */
export function useRecipePhotoLookups(): void {
  const recipes = useRecipes();
  useEffect(() => {
    void lookUpMissing(recipes);
  }, [recipes]);
}

/** Keys of recipes whose photo is being looked up right now. */
export function usePhotoPending(): ReadonlySet<string> {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pending,
    () => pending,
  );
}
