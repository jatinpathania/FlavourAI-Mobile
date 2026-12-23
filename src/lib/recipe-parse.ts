/**
 * Recipe text parsing: quantities and durations. Port of the web's `lib/recipe/parse.js`.
 *
 * Recipes are stored as plain strings ("200g Spaghetti", "Simmer for 8
 * minutes"). These helpers pull structure back out so the app can scale
 * servings, switch between metric and imperial, and spot timeable steps.
 *
 * Deliberately conservative: anything that doesn't parse cleanly is returned
 * untouched rather than guessed at. A wrong quantity is worse than no quantity.
 */

export type UnitSystem = 'metric' | 'imperial';

/* ── Fractions ────────────────────────────────────────────────────────── */

const VULGAR: Record<string, number> = {
  '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75,
  '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8,
  '⅙': 1 / 6, '⅚': 5 / 6, '⅐': 1 / 7, '⅛': 0.125,
  '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

// Ordered so the closest match wins when rendering back out.
const NICE_FRACTIONS: [number, string][] = [
  [1 / 8, '⅛'], [1 / 6, '⅙'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'],
  [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [5 / 6, '⅚'], [7 / 8, '⅞'],
];

/** 1.5 → "1½", 0.25 → "¼", 2 → "2", 3.14 → "3.1" */
export function formatAmount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';

  // Big numbers don't want fractions — nobody measures 247½ grams.
  if (value >= 10) return String(Math.round(value));

  const whole = Math.floor(value);
  const frac = value - whole;
  if (frac < 0.02) return String(whole);

  let best = '';
  let bestDiff = Infinity;
  for (const [val, glyph] of NICE_FRACTIONS) {
    const diff = Math.abs(frac - val);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = glyph;
    }
  }

  // Only use a fraction glyph when it is genuinely close, else fall back to a decimal.
  if (bestDiff > 0.04) {
    return value < 1 ? String(Math.round(value * 100) / 100) : String(Math.round(value * 10) / 10);
  }
  return whole > 0 ? `${whole}${best}` : best;
}

/** "1 1/2" | "1½" | "0.5" | "½" → number */
function readAmount(text: string): number | null {
  const t = text.trim();

  const mixedVulgar = t.match(/^(\d+)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞])$/);
  if (mixedVulgar) return parseInt(mixedVulgar[1], 10) + VULGAR[mixedVulgar[2]];

  if (VULGAR[t] !== undefined) return VULGAR[t];

  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);

  const frac = t.match(/^(\d+)\/(\d+)$/);
  if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10);

  const num = parseFloat(t);
  return Number.isFinite(num) ? num : null;
}

/* ── Units ────────────────────────────────────────────────────────────── */

type Canonical = 'g' | 'kg' | 'oz' | 'lb' | 'ml' | 'l' | 'cup' | 'tbsp' | 'tsp';
type UnitMeta = { canonical: Canonical; kind: 'mass' | 'volume'; metric: boolean };

const mass = (canonical: Canonical, metric: boolean): UnitMeta => ({ canonical, kind: 'mass', metric });
const volume = (canonical: Canonical, metric: boolean): UnitMeta => ({ canonical, kind: 'volume', metric });

const UNITS: Record<string, UnitMeta> = {
  g: mass('g', true), gram: mass('g', true), grams: mass('g', true),
  kg: mass('kg', true),
  oz: mass('oz', false), ounce: mass('oz', false), ounces: mass('oz', false),
  lb: mass('lb', false), lbs: mass('lb', false),
  ml: volume('ml', true),
  l: volume('l', true), litre: volume('l', true), liter: volume('l', true),
  cup: volume('cup', false), cups: volume('cup', false),
  tbsp: volume('tbsp', false), tablespoon: volume('tbsp', false), tablespoons: volume('tbsp', false),
  tsp: volume('tsp', false), teaspoon: volume('tsp', false), teaspoons: volume('tsp', false),
};

// Everything relative to grams / millilitres.
const TO_BASE: Record<Canonical, number> = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592, ml: 1, l: 1000, cup: 240, tbsp: 15, tsp: 5 };

const pluralise = (amount: number, unit: Canonical) => (amount > 1 && unit === 'cup' ? 'cups' : unit);

/** A readable unit for a converted amount: 0.25 kg reads worse than 250 g. */
function tidy(amount: number, unit: Canonical): { amount: number; unit: Canonical } {
  if (unit === 'g' && amount >= 1000) return { amount: amount / 1000, unit: 'kg' };
  if (unit === 'kg' && amount < 1) return { amount: amount * 1000, unit: 'g' };
  if (unit === 'ml' && amount >= 1000) return { amount: amount / 1000, unit: 'l' };
  if (unit === 'l' && amount < 1) return { amount: amount * 1000, unit: 'ml' };
  if (unit === 'tsp' && amount >= 3) return { amount: amount / 3, unit: 'tbsp' };
  if (unit === 'tbsp' && amount >= 16) return { amount: amount / 16, unit: 'cup' };
  return { amount, unit };
}

// Spoons are the same spoon in every kitchen: never rewrite "1 tsp" as "5ml", only roll them up.
const UNIVERSAL = new Set<Canonical>(['tsp', 'tbsp']);

function convert(amount: number, unit: Canonical, system: UnitSystem): { amount: number; unit: Canonical } {
  const meta = UNITS[unit];
  if (!meta) return { amount, unit };

  if (UNIVERSAL.has(meta.canonical)) {
    // Allow 3 tsp → 1 tbsp, but stop before tbsp → cup under metric.
    const rolled = tidy(amount, meta.canonical);
    if (rolled.unit === 'cup' && system === 'metric') return tidy(amount * TO_BASE[meta.canonical], 'ml');
    return rolled;
  }

  const wantMetric = system === 'metric';
  if (meta.metric === wantMetric) return tidy(amount, meta.canonical);

  const base = amount * TO_BASE[meta.canonical];
  const target: Canonical = meta.kind === 'mass' ? (wantMetric ? 'g' : 'oz') : wantMetric ? 'ml' : 'cup';
  return tidy(base / TO_BASE[target], target);
}

/* ── Ingredients ──────────────────────────────────────────────────────── */

const UNIT_PATTERN = Object.keys(UNITS)
  .sort((a, b) => b.length - a.length)
  .join('|');
const AMOUNT_PATTERN =
  '\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?\\s*[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞]|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞]|\\d+(?:\\.\\d+)?';
const INGREDIENT_RE = new RegExp(`^\\s*(${AMOUNT_PATTERN})\\s*(${UNIT_PATTERN})?\\b\\s*(.*)$`, 'i');

export type ParsedIngredient = { amount: number | null; unit: Canonical | null; name: string; text: string };

/**
 * "200g Spaghetti" → { amount: 200, unit: 'g', name: 'Spaghetti' }
 * "Black Pepper"   → { amount: null, unit: null, name: 'Black Pepper' }
 */
export function parseIngredient(line: string): ParsedIngredient {
  const text = String(line ?? '').trim();
  if (!text) return { amount: null, unit: null, name: '', text };

  const m = text.match(INGREDIENT_RE);
  if (!m) return { amount: null, unit: null, name: text, text };

  const amount = readAmount(m[1]);
  if (amount === null) return { amount: null, unit: null, name: text, text };

  const unit = m[2] ? (UNITS[m[2].toLowerCase()]?.canonical ?? null) : null;
  const name = (m[3] || '').trim();
  // "2 Eggs" is a count, not a measurement — still scalable, just unitless.
  return { amount, unit, name: name || text, text };
}

/** Rewrite an ingredient line for a new serving count and unit system. Unparseable lines come back unchanged. */
export function scaleIngredient(line: string, factor = 1, system: UnitSystem = 'metric'): string {
  const parsed = parseIngredient(line);
  if (parsed.amount === null) return parsed.text;

  let amount = parsed.amount * factor;
  let unit = parsed.unit;
  if (unit) {
    const converted = convert(amount, unit, system);
    amount = converted.amount;
    unit = converted.unit;
  }

  const shown = formatAmount(amount);
  if (!shown) return parsed.text;
  if (!unit) return `${shown} ${parsed.name}`.trim();

  // Metric shorthand hugs the number ("200g"); imperial words don't ("2 cups").
  const tight = unit === 'g' || unit === 'kg' || unit === 'ml' || unit === 'l';
  const label = pluralise(amount, unit);
  return tight ? `${shown}${label} ${parsed.name}`.trim() : `${shown} ${label} ${parsed.name}`.trim();
}

/** True when at least one line carries a quantity worth scaling. */
export const hasQuantities = (lines: string[] = []) => lines.some((l) => parseIngredient(l).amount !== null);

/* ── Durations ────────────────────────────────────────────────────────── */

const DURATION_RE = /(\d+(?:\.\d+)?)\s*(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;

export type Duration = { minutes: number; label: string; seconds: number };

/**
 * Every timeable duration in a step.
 *   "Simmer for 8 minutes"   → [{ minutes: 8, label: '8 min' }]
 *   "Bake for 12-15 minutes" → [{ minutes: 15, label: '15 min' }]  (upper bound: check early, don't burn it)
 *   "Stir for 30 seconds"    → [{ minutes: 0.5, label: '30 sec' }]
 */
export function parseDurations(text: string): Duration[] {
  if (!text) return [];
  const out: Duration[] = [];
  const seen = new Set<string>();

  for (const m of text.matchAll(DURATION_RE)) {
    const lower = m[1] ? parseFloat(m[1]) : NaN;
    const upper = m[2] ? parseFloat(m[2]) : null;
    const value = upper ?? lower;
    if (!Number.isFinite(value) || value <= 0) continue;

    const unit = m[3].toLowerCase();
    let minutes: number;
    let label: string;
    if (unit.startsWith('h')) {
      minutes = value * 60;
      label = `${formatAmount(value)} hr`;
    } else if (unit.startsWith('s')) {
      minutes = value / 60;
      label = `${Math.round(value)} sec`;
    } else {
      minutes = value;
      label = `${formatAmount(value)} min`;
    }

    // Timers under ~20s are noise; so is the same duration twice in one step.
    if (minutes < 0.33 || minutes > 600 || seen.has(label)) continue;
    seen.add(label);
    out.push({ minutes, label, seconds: Math.round(minutes * 60) });
  }
  return out;
}

/** Plain text of a step, whatever shape it was stored in. */
export function stepText(step: unknown): string {
  if (typeof step === 'string') return step;
  if (step && typeof step === 'object') {
    const s = step as { instruction?: unknown; step?: unknown; text?: unknown };
    for (const v of [s.instruction, s.step, s.text]) if (typeof v === 'string' && v) return v;
  }
  return '';
}
