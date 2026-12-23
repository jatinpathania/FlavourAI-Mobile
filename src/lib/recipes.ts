import { stepText } from './recipe-parse';
import { KEYS, readJSON, updateJSON, useStored, writeJSON } from './store';

/**
 * The recipe library, favourites, shopping list hand-off and "start cooking".
 * Ports of the web's `lib/recipe/normalize.js` and the recipe parts of
 * `context/KitchenDataContext.jsx`, writing the same keys and shapes.
 */

/** One recipe shape for the whole app (the web's `normalizeRecipe` output). */
export type Recipe = {
  id: string;
  /** Stable identity across the library, favourites, chat and the meal plan (from the name). */
  key: string;
  name: string;
  emoji: string;
  image: string;
  description: string;
  /** Display string, e.g. "25 min". */
  time: string;
  minutes: number | null;
  /** Per serving. */
  calories: number | null;
  /** Display string, e.g. "24g". */
  protein: string;
  difficulty: string;
  category: string;
  ingredients: string[];
  steps: string[];
  // Optional extras (mobile; the web ignores them). The quantities are for `servings` people.
  servings?: number;
  carbs?: number | null;
  fat?: number | null;
  tags?: string[];
  /** Set when no photo was found, so the lookup isn't repeated for a week. */
  photoCheckedAt?: number;
  /** On favourites: when it was favourited. */
  savedAt?: string;
};

/** What the quantities in a recipe are for when it doesn't say (the web's cook page assumes 2). */
export const BASE_SERVINGS = 2;

/* ── Identity ─────────────────────────────────────────────────────────── */

type Named = string | { name?: unknown; recipeName?: unknown } | null | undefined;

// Greek through Khmer, Japanese, Chinese, Korean: letters the web's key drops.
const OTHER_SCRIPT = /[\u0370-\u1fff\u3040-\ud7ff]/;

/**
 * "Pasta Carbonara" → "pasta-carbonara", the same as the web's `recipeKey`. Names in another script
 * (Hindi, Chinese…) keep their letters: the web's rule would give them all the same empty key.
 */
export function recipeKey(recipe: Named): string {
  const name = typeof recipe === 'string' ? recipe : String(recipe?.name || recipe?.recipeName || '');
  const separators = OTHER_SCRIPT.test(name) ? /[\s!-/:-@[-`{-~]+/g : /[^a-z0-9]+/g;
  return name.toLowerCase().replace(separators, '-').replace(/^-|-$/g, '');
}

let seq = 0;
/** Short unique id, same format as the web's `uid()`. */
export const uid = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

/* ── Normalising ──────────────────────────────────────────────────────── */

const toNumber = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : null;
  // "1,300 kcal" is 1300, not 1.
  const m = String(v ?? '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').match(/\d+(?:\.\d+)?/);
  return m ? Math.round(parseFloat(m[0])) : null;
};

/** "25 min" → 25, "1 hr 20 min" → 80, "1½ hours" → 90. */
const toMinutes = (v: unknown): number | null => {
  if (typeof v !== 'string') return toNumber(v);
  const text = v.replace(/(\d)\s*½/g, '$1.5').replace(/½/g, '0.5');
  const hours = text.match(/(\d+(?:\.\d+)?)\s*(?:(?:-|–|to)\s*\d+(?:\.\d+)?\s*)?h(?:ours?|rs?)?(?![a-z])/i);
  if (!hours) return toNumber(text);
  const minutes = text.slice((hours.index ?? 0) + hours[0].length).match(/(\d+)\s*m/i);
  return Math.round(parseFloat(hours[1]) * 60) + (minutes ? parseInt(minutes[1], 10) : 0);
};

const toTime = (v: unknown): string => {
  if (v == null || v === '') return '';
  if (typeof v === 'number') return `${v} min`;
  const s = String(v).trim();
  // "25m" / "25" → "25 min"; leave "1 hr 10 min" alone
  if (/^\d+\s*m?$/i.test(s)) return `${parseInt(s, 10)} min`;
  return s;
};

const toList = (v: unknown): string[] => {
  if (Array.isArray(v)) {
    return v
      .map((x) => {
        if (typeof x === 'string') return x;
        const o = (x ?? {}) as { name?: unknown; item?: unknown };
        return typeof o.name === 'string' ? o.name : typeof o.item === 'string' ? o.item : stepText(x);
      })
      .map((x) => String(x || '').trim())
      .filter(Boolean);
  }
  if (typeof v === 'string') return v.split('\n').map((s) => s.trim()).filter(Boolean);
  return [];
};

const servingsFrom = (raw: Record<string, unknown>): number | undefined => {
  const n = parseInt(String(raw.servings ?? ''), 10);
  if (n > 0 && n <= 50) return n;
  // Chat recipes say it in their intro line: "Serves 4. …" (baking: "Makes 12").
  const m = String(raw.description ?? '').match(/\b(?:serves|makes)\s+(\d{1,2})\b/i);
  return m ? parseInt(m[1], 10) : undefined;
};

/** Accepts any recipe-ish object (library, chat, AI generator, web data) and returns a `Recipe`. */
export function normalizeRecipe(input: unknown): Recipe {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const name = String(raw.name || raw.recipeName || raw.title || 'Untitled recipe').trim();
  const steps = toList(Array.isArray(raw.steps) && raw.steps.length ? raw.steps : raw.instructions);
  const protein = raw.protein == null ? '' : typeof raw.protein === 'number' ? `${raw.protein}g` : String(raw.protein);
  const key = recipeKey(name);

  const recipe: Recipe = {
    id: String(raw.id || raw._id || key || Date.now()),
    key,
    name,
    emoji: str(raw.emoji) || '🍽️',
    image: str(raw.image) || str(raw.imageUrl),
    description: str(raw.description) || str(raw.desc),
    time: toTime(raw.time ?? raw.cookTime),
    minutes: toMinutes(raw.time ?? raw.cookTime),
    calories: toNumber(raw.calories),
    protein,
    difficulty: str(raw.difficulty),
    category: String(raw.category || 'dinner').toLowerCase(),
    ingredients: toList(raw.ingredients),
    steps,
  };

  const servings = servingsFrom(raw);
  if (servings) recipe.servings = servings;
  const carbs = toNumber(raw.carbs);
  const fat = toNumber(raw.fat);
  if (carbs !== null) recipe.carbs = carbs;
  if (fat !== null) recipe.fat = fat;
  if (Array.isArray(raw.tags)) recipe.tags = raw.tags.filter((t): t is string => typeof t === 'string');
  if (typeof raw.photoCheckedAt === 'number') recipe.photoCheckedAt = raw.photoCheckedAt;
  if (typeof raw.savedAt === 'string') recipe.savedAt = raw.savedAt;
  return recipe;
}

/**
 * Pull a recipe out of the compact text format the chat model uses:
 *
 *   Lemon Garlic Chicken
 *   380 kcal | 32g protein | 22 min
 *   Serves 2. …
 *   Ingredients:
 *   - ...
 *   Steps:
 *   1. ...
 *
 * Returns null for anything that isn't clearly a recipe, so normal answers render as prose.
 */
export function parseRecipeText(text: string): Recipe | null {
  if (!text || !/ingredients\s*:/i.test(text) || !/(steps|method|instructions)\s*:/i.test(text)) return null;

  const lines = String(text)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let title = '';
  let stats = '';
  let intro = '';
  let section: '' | 'ingredients' | 'steps' = '';
  const ingredients: string[] = [];
  const steps: string[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase().replace(/[*#]/g, '').trim();
    if (/^ingredients\s*:/.test(lower)) {
      section = 'ingredients';
      continue;
    }
    if (/^(steps|method|instructions)\s*:/.test(lower)) {
      section = 'steps';
      continue;
    }

    const clean = line.replace(/^[-•*]\s*|^\d+[.)]\s*/, '').replace(/\*\*/g, '').trim();
    if (!clean) continue;

    if (section === 'ingredients') ingredients.push(clean);
    else if (section === 'steps') steps.push(clean);
    else if (!title) title = line.replace(/[*#]/g, '').trim();
    else if (!stats && /kcal|cal|protein|min|\|/i.test(line)) stats = line.replace(/\*\*/g, '');
    else intro = intro ? `${intro} ${clean}` : clean;
  }

  if (!title || !ingredients.length || !steps.length) return null;

  const parts = stats.split('|').map((s) => s.trim());
  const find = (re: RegExp) => parts.find((p) => re.test(p)) || '';
  const caloriesPart = find(/kcal|cal/i) || parts[0] || '';
  const proteinPart = find(/protein|\dg\b/i);
  const timePart = find(/min|hr|hour/i);

  return normalizeRecipe({
    name: title.replace(/^recipe\s*(name)?\s*:\s*/i, ''),
    emoji: '🍳',
    calories: caloriesPart,
    protein: proteinPart.replace(/protein/i, '').trim(),
    time: timePart,
    description: intro,
    ingredients,
    steps,
  });
}

/* ── Sample library (seeded on first launch, as on the web) ───────────── */

type Sample = Partial<Recipe> & { name: string; diet: string[] };

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=70`;

const SAMPLES: Sample[] = [
  {
    name: 'Pasta Carbonara', emoji: '🍝', time: '25', calories: 450, protein: '24g', difficulty: 'Medium', category: 'dinner',
    image: photo('photo-1612874742237-6526221588e3'), description: 'Silky eggs, pecorino, crisp pancetta.', diet: ['none', 'high-protein'],
    ingredients: ['200g Spaghetti', '3 Egg yolks', '50g Pecorino Romano', '100g Pancetta', '1 tsp Black pepper'],
    steps: [
      'Bring a large pot of well-salted water to a rolling boil.',
      'Fry the diced pancetta over medium heat until crisp, about 6 minutes.',
      'Whisk the egg yolks with grated pecorino and plenty of black pepper.',
      'Cook the spaghetti until al dente; keep half a cup of pasta water.',
      'Off the heat, toss pasta with the pancetta and its fat.',
      'Add the egg mix and toss fast, loosening with pasta water until glossy.',
    ],
  },
  {
    name: 'Avocado Toast', emoji: '🥑', time: '10', calories: 280, protein: '7g', difficulty: 'Easy', category: 'breakfast',
    image: photo('photo-1588137378633-dea1336ce1e2'), description: 'Crunchy sourdough, lemony avocado.', diet: ['none', 'vegetarian', 'vegan'],
    ingredients: ['2 slices Sourdough bread', '1 Avocado', '½ Lemon', '1 tsp Red pepper flakes', '1 tsp Flaky salt'],
    steps: [
      'Toast the sourdough until deeply golden.',
      'Mash the avocado coarsely with lemon juice and salt.',
      'Spread thickly and finish with chilli flakes and olive oil.',
    ],
  },
  {
    name: 'Chicken Stir Fry', emoji: '🥢', time: '20', calories: 380, protein: '34g', difficulty: 'Easy', category: 'dinner',
    image: photo('photo-1603133872878-684f208fb84b'), description: 'Fast, glossy, crunchy peppers.', diet: ['none', 'high-protein'],
    ingredients: ['300g Chicken breast', '2 Bell peppers', '3 tbsp Soy sauce', '20g Ginger', '3 Garlic cloves'],
    steps: [
      'Slice the chicken thinly and pat it dry.',
      'Sear the chicken in a smoking-hot wok for 3 minutes.',
      'Add garlic and ginger and stir for 30 seconds.',
      'Toss in the peppers for 2 minutes, then the soy sauce. Serve.',
    ],
  },
  {
    name: 'Greek Salad', emoji: '🥗', time: '15', calories: 220, protein: '9g', difficulty: 'Easy', category: 'lunch',
    image: photo('photo-1540420773420-3366772f4999'), description: 'Tomato, cucumber, a slab of feta.', diet: ['none', 'vegetarian', 'keto'],
    ingredients: ['1 Cucumber', '4 Tomatoes', '½ Red onion', '200g Feta cheese', '80g Kalamata olives'],
    steps: [
      'Cut tomatoes into wedges and cucumber into half-moons.',
      'Soak thin-sliced onion in cold water for 5 minutes.',
      'Combine with olives, dress with oil, vinegar and oregano.',
      'Top with feta and rest 5 minutes before serving.',
    ],
  },
  {
    name: 'Baked Garlic Salmon', emoji: '🐟', time: '20', calories: 450, protein: '38g', difficulty: 'Easy', category: 'dinner',
    image: photo('photo-1467003909585-2f8a72700288'), description: 'Lemon, dill, flaky in 15 minutes.', diet: ['none', 'pescatarian', 'keto', 'high-protein'],
    ingredients: ['200g Salmon fillet', '1 tbsp Olive oil', '2 Garlic cloves', '1 Lemon', 'Fresh dill'],
    steps: [
      'Heat the oven to 200°C.',
      'Rub the salmon with oil, garlic, salt and pepper.',
      'Top with lemon slices and dill.',
      'Bake for 12-15 minutes until it flakes.',
    ],
  },
  {
    name: 'Chickpea Grain Bowl', emoji: '🥙', time: '15', calories: 420, protein: '18g', difficulty: 'Easy', category: 'lunch',
    image: photo('photo-1512621776951-a57141f2eefd'), description: 'Quinoa, chickpeas, tahini drizzle.', diet: ['none', 'vegetarian', 'vegan'],
    ingredients: ['1 cup Quinoa', '½ cup Roasted chickpeas', '½ Avocado', 'Cherry tomatoes', '2 tbsp Tahini'],
    steps: [
      'Spoon cooked quinoa into a bowl.',
      'Arrange chickpeas, avocado and tomatoes on top.',
      'Whisk tahini with lemon and water; drizzle and serve.',
    ],
  },
  {
    name: 'Miso Ramen', emoji: '🍜', time: '35', calories: 380, protein: '22g', difficulty: 'Medium', category: 'dinner',
    image: photo('photo-1569718212165-3a8278d5f624'), description: 'Warming broth, soft eggs.', diet: ['none', 'vegetarian'],
    ingredients: ['2 packs Ramen noodles', '1 l Vegetable broth', '3 tbsp Miso paste', '2 Eggs', '1 cup Mushrooms'],
    steps: [
      'Simmer the broth.',
      'Whisk miso into a cup of broth, then stir it back in.',
      'Boil the eggs for 6 minutes and cook the noodles separately.',
      'Ladle broth over noodles; top with eggs and mushrooms.',
    ],
  },
  {
    name: 'Banana Smoothie', emoji: '🍌', time: '5', calories: 190, protein: '9g', difficulty: 'Easy', category: 'snack',
    image: photo('photo-1553530666-ba11a7da3888'), description: 'Creamy, quick, no added sugar.', diet: ['none', 'vegetarian'],
    ingredients: ['2 Bananas', '150g Greek yogurt', '1 tbsp Honey', '200ml Milk', '6 Ice cubes'],
    steps: ['Add everything to a blender.', 'Blend on high for 45 seconds until smooth.'],
  },
];

export const SAMPLE_RECIPES: (Recipe & { diet: string[] })[] = SAMPLES.map((s) => ({ ...normalizeRecipe(s), diet: s.diet }));

/** Samples that fit a diet; rotated by a stable salt (the day) so the picks vary without flickering. */
export function suggestionsFor(diet = 'none', count = 4, salt = 0): Recipe[] {
  const pool = SAMPLE_RECIPES.filter((r) => diet === 'none' || r.diet.includes(diet));
  const list = pool.length ? pool : SAMPLE_RECIPES;
  const start = list.length ? salt % list.length : 0;
  return [...list.slice(start), ...list.slice(0, start)].slice(0, count);
}

/** First launch: give the kitchen the sample recipes, exactly like the web does. */
export function seedKitchen(): void {
  if (readJSON<unknown>(KEYS.recipes, null) === null) {
    writeJSON(
      KEYS.recipes,
      SAMPLE_RECIPES.map(({ diet: _diet, ...r }) => r),
    );
  }
}

/* ── Library ──────────────────────────────────────────────────────────── */

const NO_RECIPES: Recipe[] = [];
const asList = (v: unknown): Recipe[] => (Array.isArray(v) ? (v as Recipe[]) : NO_RECIPES);
const keyOf = (r: Recipe) => r.key || recipeKey(r);

export const readRecipes = (): Recipe[] => asList(readJSON<Recipe[]>(KEYS.recipes, NO_RECIPES));
export const useRecipes = (): Recipe[] => asList(useStored<Recipe[]>(KEYS.recipes, NO_RECIPES));
export const useFavourites = (): Recipe[] => asList(useStored<Recipe[]>(KEYS.favourites, NO_RECIPES));

/** Adds a recipe unless one with the same name is already saved. `overwrite` replaces it (keeping its id). */
export function saveRecipe(raw: unknown, { overwrite = false } = {}): { recipe: Recipe; added: boolean } {
  const recipe = normalizeRecipe(raw);
  let added = false;
  let stored = recipe;
  updateJSON<Recipe[]>(KEYS.recipes, NO_RECIPES, (list) => {
    const arr = asList(list);
    const i = arr.findIndex((r) => keyOf(r) === recipe.key);
    if (i === -1) {
      added = true;
      return [recipe, ...arr];
    }
    if (!overwrite) {
      stored = arr[i];
      return arr;
    }
    const next = [...arr];
    // The new version as it is, not mixed with the old one's servings or nutrition. Only the photo carries over.
    next[i] = { ...recipe, id: arr[i].id, image: recipe.image || arr[i].image || '' };
    stored = next[i];
    return next;
  });
  return { recipe: stored, added };
}

export function deleteRecipe(id: string): void {
  updateJSON<Recipe[]>(KEYS.recipes, NO_RECIPES, (list) => asList(list).filter((r) => r.id !== id));
}

/** Merge `patch` into the saved recipe with this key (e.g. `{ image }`). */
export function updateRecipe(key: string, patch: Partial<Recipe>): void {
  updateJSON<Recipe[]>(KEYS.recipes, NO_RECIPES, (list) => asList(list).map((r) => (keyOf(r) === key ? { ...r, ...patch } : r)));
}

/** A recipe by key: the library first, then favourites (a favourite outlives its library copy), then the samples. */
export function findRecipe(key: string, recipes: Recipe[], favourites: Recipe[]): Recipe | null {
  const hit =
    recipes.find((r) => keyOf(r) === key) ?? favourites.find((r) => keyOf(r) === key) ?? SAMPLE_RECIPES.find((r) => r.key === key);
  return hit ? normalizeRecipe(hit) : null;
}

/* ── Favourites ───────────────────────────────────────────────────────── */

export function useIsFavourite(recipe: Named): boolean {
  const key = recipeKey(recipe);
  return useFavourites().some((f) => f.key === key);
}

/** Adds or removes a favourite (a full copy of the recipe). Returns true when it was added. */
export function toggleFavourite(raw: unknown): boolean {
  const recipe = normalizeRecipe(raw);
  let added = false;
  updateJSON<Recipe[]>(KEYS.favourites, NO_RECIPES, (list) => {
    const arr = asList(list);
    if (arr.some((f) => f.key === recipe.key)) return arr.filter((f) => f.key !== recipe.key);
    added = true;
    return [{ ...recipe, savedAt: new Date().toISOString() }, ...arr];
  });
  return added;
}

/* ── Shopping list ────────────────────────────────────────────────────── */

export type ShoppingItem = {
  id: string;
  name: string;
  checked: boolean;
  aisle: Aisle;
  /** Recipe it came from. */
  source: string;
  addedAt: string;
};

export type Aisle = 'produce' | 'protein' | 'dairy' | 'pantry' | 'other';

/** Rough aisle grouping (same rules as the web). */
const AISLES: { id: Aisle; match: RegExp }[] = [
  { id: 'produce', match: /lettuce|tomato|onion|garlic|pepper(?!corn)|spinach|avocado|lemon|lime|herb|basil|parsley|dill|cucumber|carrot|potato|mushroom|ginger|chilli|chili|broccoli|peas|asparagus|berry|berries|banana|apple|scallion|celery|corn|kale|zucchini|olive(?! oil)/i },
  { id: 'protein', match: /chicken|beef|pork|lamb|salmon|fish|shrimp|prawn|tofu|egg|turkey|bacon|pancetta|sausage|mince|paneer/i },
  { id: 'dairy', match: /milk|cheese|butter|yogurt|yoghurt|cream|feta|parmesan|pecorino|mozzarella/i },
  { id: 'pantry', match: /rice|pasta|spaghetti|noodle|ramen|flour|sugar|oil|vinegar|sauce|soy|stock|broth|bean|lentil|chickpea|quinoa|oat|bread|sourdough|spice|salt|pepper|honey|tahini|miso|seed|nut|shell|flakes/i },
];

export const aisleFor = (name = ''): Aisle => AISLES.find((a) => a.match.test(name))?.id ?? 'other';

/** Adds ingredient lines to the shopping list. Ones already on it are skipped, or put back if they were ticked off. Returns how many are new to buy. */
export function addShoppingItems(names: string[], source = ''): number {
  const incoming = names.map((n) => n.trim()).filter(Boolean);
  if (!incoming.length) return 0;

  let added = 0;
  updateJSON<ShoppingItem[]>(KEYS.shopping, [], (list) => {
    const arr = Array.isArray(list) ? list : [];
    const seen = new Set(arr.filter((i) => !i.checked).map((i) => i.name.toLowerCase()));
    const bought = new Set(arr.filter((i) => i.checked).map((i) => i.name.toLowerCase()));
    const again = new Set<string>();
    const fresh: ShoppingItem[] = [];
    for (const name of incoming) {
      if (seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      if (bought.has(name.toLowerCase())) {
        again.add(name.toLowerCase());
        continue;
      }
      fresh.push({ id: uid(), name, checked: false, aisle: aisleFor(name), source, addedAt: new Date().toISOString() });
    }
    added = fresh.length + again.size;
    if (!added) return arr;
    return [...fresh, ...arr.map((i) => (i.checked && again.has(i.name.toLowerCase()) ? { ...i, checked: false, source: source || i.source } : i))];
  });
  return added;
}

/* ── Cooking ──────────────────────────────────────────────────────────── */

/** Same dish, same ingredients, same steps (a shared name isn't enough). */
export const sameRecipe = (a: Recipe, b: Recipe) =>
  JSON.stringify([a.key, a.steps, a.ingredients]) === JSON.stringify([b.key, b.steps, b.ingredients]);

export type CookProgress = {
  key: string;
  /** Index of the step on screen. */
  step: number;
  /** Indexes of finished steps. */
  done: number[];
  total: number;
  startedAt: string | null;
  finishedAt: string | null;
};

/**
 * Hand a recipe to cook mode, adding it to the library if it's new. It cooks exactly the recipe given: a saved
 * one with the same name may differ (the AI adapts dishes to a diet without renaming them).
 * Cooking the same recipe again before finishing carries on where it was.
 */
export function startCooking(raw: unknown): Recipe {
  const recipe = normalizeRecipe(raw);
  const { recipe: saved } = saveRecipe(recipe);
  recipe.image ||= saved.image || '';

  const active = readJSON<Recipe | null>(KEYS.activeRecipe, null);
  const progress = readJSON<CookProgress | null>(KEYS.cookProgress, null);
  const underway = !!progress?.startedAt && !progress.finishedAt;
  if (underway && active && sameRecipe(active, recipe)) return recipe;

  writeJSON(KEYS.activeRecipe, recipe);
  writeJSON<CookProgress>(KEYS.cookProgress, {
    key: recipe.key,
    step: 0,
    done: [],
    total: recipe.steps.length,
    startedAt: null,
    finishedAt: null,
  });
  return recipe;
}
