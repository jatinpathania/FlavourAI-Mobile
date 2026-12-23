import type { Aisle, ShoppingItem } from './recipes';
import { KEYS, readJSON, updateJSON, useStored } from './store';

/** The shopping list screen's side of `flavourai_shopping`. Items are added with `addShoppingItems` (recipes.ts). */

const NO_ITEMS: ShoppingItem[] = [];
const asItems = (v: unknown): ShoppingItem[] => (Array.isArray(v) ? (v as ShoppingItem[]) : NO_ITEMS);

/** In the order you'd walk the shop. */
export const AISLES: { id: Aisle; label: string; emoji: string }[] = [
  { id: 'produce', label: 'Produce', emoji: '🥦' },
  { id: 'protein', label: 'Meat & Protein', emoji: '🍗' },
  { id: 'dairy', label: 'Dairy', emoji: '🧀' },
  { id: 'pantry', label: 'Pantry', emoji: '🫙' },
  { id: 'other', label: 'Other', emoji: '🛒' },
];

export const useShopping = (): ShoppingItem[] => asItems(useStored<ShoppingItem[]>(KEYS.shopping, NO_ITEMS));

const edit = (fn: (items: ShoppingItem[]) => ShoppingItem[]) => updateJSON<ShoppingItem[]>(KEYS.shopping, NO_ITEMS, (v) => fn(asItems(v)));

export const toggleShoppingItem = (id: string) => edit((l) => l.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)));

/** Removes the items `drop` matches; returns an undo that puts them back (keeping anything added since). */
export function removeShoppingItems(drop: (item: ShoppingItem) => boolean): () => void {
  const before = asItems(readJSON<ShoppingItem[]>(KEYS.shopping, NO_ITEMS));
  edit((l) => l.filter((i) => !drop(i)));
  return () =>
    edit((now) => {
      const known = new Set(before.map((i) => i.id));
      return [...now.filter((i) => !known.has(i.id)), ...before.map((b) => now.find((i) => i.id === b.id) ?? b)];
    });
}

/** Items per aisle, empty aisles left out. */
export const groupByAisle = (items: ShoppingItem[]) =>
  AISLES.map((aisle) => ({
    ...aisle,
    items: items.filter((i) => (AISLES.some((a) => a.id === i.aisle) ? i.aisle : 'other') === aisle.id),
  })).filter((group) => group.items.length > 0);

/** Plain text for sharing: only what's still to buy. */
export const shoppingText = (items: ShoppingItem[]) =>
  groupByAisle(items.filter((i) => !i.checked))
    .map((g) => `${g.label}\n${g.items.map((i) => `- ${i.name}`).join('\n')}`)
    .join('\n\n');
