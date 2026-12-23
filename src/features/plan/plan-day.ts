import { useSyncExternalStore } from 'react';

import { dateKey } from '@/lib/date';
import { goToTab } from '@/lib/navigation';

/**
 * The day open on the Plan tab. Outside the screen, so the week planner and
 * "added to your plan" messages can open a day. `null` = today, whichever day that is.
 */
let picked: string | null = null;
const listeners = new Set<() => void>();

export function setPlanDay(day: string | null) {
  picked = day;
  listeners.forEach((listener) => listener());
}

export const usePlanDay = (): string | null =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => picked,
    () => null,
  );

/** Show a day on the Plan tab, from any screen. */
export function openPlanDay(day: string) {
  setPlanDay(day === dateKey() ? null : day);
  goToTab('/plan');
}
