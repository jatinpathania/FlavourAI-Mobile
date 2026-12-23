import { seedKitchen } from './recipes';
import { KEYS, removeKey, type StoreKey } from './store';
import { removeAllTimers } from './timers';

const KITCHEN_KEYS: StoreKey[] = [
  KEYS.recipes, KEYS.favourites, KEYS.shopping, KEYS.settings, KEYS.cookHistory, KEYS.calories, KEYS.calorieGoal,
  KEYS.mealPlan, KEYS.activeRecipe, KEYS.cookProgress, KEYS.timers, KEYS.pantry,
];

/** Wipe the kitchen data on this phone and bring back the sample recipes (web: `resetKitchen`). The account, chat and theme stay. */
export function resetKitchen(): void {
  removeAllTimers();
  KITCHEN_KEYS.forEach(removeKey);
  seedKitchen();
}
