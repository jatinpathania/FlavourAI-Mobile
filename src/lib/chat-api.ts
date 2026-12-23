import { apiRequest, type GuestQuota } from './api';
import { aiPreferences } from './settings';

/**
 * AI and recipe-photo endpoints. Shapes from the backend's `app/api/chat/**`
 * and `app/api/recipes/photo` route files. These AI routes don't always send
 * `success`: failures are thrown by `apiRequest` from the HTTP status.
 */

// Model calls can take a while on a cold start.
const AI_TIMEOUT_MS = 90_000;

export type ChatTurn = { role: 'user' | 'ai'; content: string };

/** `/chat` in `chat` mode. `success: false` (HTTP 200) means the AI was busy; `offTopic` means the question wasn't about food. */
export type ChatReply = {
  success?: boolean;
  message?: string;
  offTopic?: boolean;
  quota?: GuestQuota;
};

/** What `/chat/generate-recipe` returns in `recipe` (before normalising). */
export type GeneratedRecipe = {
  recipeName?: string;
  name?: string;
  description?: string;
  servings?: number;
  time?: number | string;
  difficulty?: string;
  ingredients?: string[];
  instructions?: string[];
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  tags?: string[];
  emoji?: string;
};

/** A dish in an AI plan. `uses` (week planner only) lists the picked vegetables it needs. */
export type PlannedDish = { name: string; emoji?: string; calories?: number | null; uses?: string[] };

export type RecipePhoto = { success: boolean; url: string | null; reason?: 'NOT_FOUND' | 'DAILY_LIMIT' };

export const chatApi = {
  /** Ask the kitchen AI. `history` is the last few turns, oldest first. */
  send: (message: string, history: ChatTurn[], signal?: AbortSignal) =>
    apiRequest<ChatReply>('/chat', {
      method: 'POST',
      body: { message, history, mode: 'chat', preferences: aiPreferences() },
      timeoutMs: AI_TIMEOUT_MS,
      signal,
    }),

  /** Calories for a food and portion (`/chat` in `estimate` mode). `success: false` means it couldn't tell. */
  estimateCalories: (food: string, portion: string) =>
    apiRequest<{ success?: boolean; calories?: number; message?: string; quota?: GuestQuota }>('/chat', {
      method: 'POST',
      body: { message: food, history: [], mode: 'estimate', portion, preferences: aiPreferences() },
      timeoutMs: AI_TIMEOUT_MS,
    }),

  /** One day of meals (`/chat` in `plan` mode). `day` is a day name, e.g. "Monday". */
  planDay: (day: string) =>
    apiRequest<{ success?: boolean; meals?: Record<string, PlannedDish>; message?: string; quota?: GuestQuota }>('/chat', {
      method: 'POST',
      body: { message: day, history: [], mode: 'plan', preferences: aiPreferences() },
      timeoutMs: AI_TIMEOUT_MS,
    }),

  /**
   * Breakfast, lunch and dinner for up to 7 days, using only the given vegetables (checked on the
   * server, which drops dishes it can't fix: `dropped`). Counts as one prompt. 502 when the AI fails.
   */
  planWeek: (input: { vegetables: string[]; staples: string[]; days: string[] }) =>
    apiRequest<{ success: boolean; days?: Record<string, PlannedDish>[]; dropped?: number; message?: string; quota?: GuestQuota }>('/chat/plan-week', {
      method: 'POST',
      body: { ...input, preferences: aiPreferences() },
      // The server may ask the model twice (plan, then repair).
      timeoutMs: 120_000,
    }),

  /** Ingredients (or a dish) in, one structured recipe out. 422 `OFF_TOPIC` when the input isn't food. */
  generateRecipe: (ingredients: string) =>
    apiRequest<{ success: boolean; recipe: GeneratedRecipe; quota?: GuestQuota }>('/chat/generate-recipe', {
      method: 'POST',
      body: { ingredients, preferences: aiPreferences() },
      timeoutMs: AI_TIMEOUT_MS,
    }),
};

/** A real photo of a dish, or `url: null` with a reason. Open to guests; doesn't count as an AI prompt. */
export const recipePhotoApi = {
  find: (name: string) => apiRequest<RecipePhoto>(`/recipes/photo?name=${encodeURIComponent(name)}`),
};
