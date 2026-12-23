import { KEYS, updateJSON, useStored } from './store';
import { DEFAULT_STAPLES, STAPLES, VEGETABLES } from './vegetables';

/** What the week planner remembers (web key and shape: `flavourai_pantry`). */
type StoredPantry = {
  /** Catalogue ids. */
  vegetables?: string[];
  /** Vegetables the user typed in. */
  custom?: string[];
  /** Staple ids; absent = the defaults. */
  staples?: string[];
  lastPlan?: { dates: string[]; createdAt: string };
};

export const MAX_CUSTOM = 15;

const asPantry = (v: unknown): StoredPantry => (v && typeof v === 'object' && !Array.isArray(v) ? (v as StoredPantry) : {});
const list = (v: unknown, fallback: string[] = []): string[] => (Array.isArray(v) ? (v as string[]) : fallback);

export function usePantry() {
  const stored = asPantry(useStored<StoredPantry | null>(KEYS.pantry, null));
  const vegetables = list(stored.vegetables);
  const custom = list(stored.custom);
  const staples = list(stored.staples, DEFAULT_STAPLES);
  return {
    vegetables,
    custom,
    staples,
    lastDates: list(stored.lastPlan?.dates),
    /** Names as the API expects them. */
    vegetableNames: [...VEGETABLES.filter((v) => vegetables.includes(v.id)).map((v) => v.name), ...custom],
    stapleNames: STAPLES.filter((s) => staples.includes(s.id)).map((s) => s.name),
  };
}

export const savePantry = (patch: Partial<StoredPantry>) =>
  updateJSON<StoredPantry | null>(KEYS.pantry, null, (p) => ({ ...asPantry(p), ...patch }));
