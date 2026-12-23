import { toast } from '@/components/ui/Toast';
import { errorMessage, GuestLimitError } from '@/lib/api';
import { chatApi, type PlannedDish } from '@/lib/chat-api';
import { dayName } from '@/lib/date';
import { guestQuota } from '@/lib/guest-quota';
import { fillDays } from '@/lib/meal-plan';
import { savePantry } from '@/lib/pantry';

import { openPlanDay } from './plan-day';

/** AI planning. Not tied to a screen: the plan lands and is announced even if you've moved on. */

const WEEK_SLOTS = ['Breakfast', 'Lunch', 'Dinner'] as const;

const failed = (err: unknown, fallback: string) => {
  guestQuota.recordFailure(err);
  // For the guest limit, the sign-in sheet opens on its own.
  if (!(err instanceof GuestLimitError)) toast(errorMessage(err, fallback), { tone: 'error' });
};

/** "Fill with AI": plans a day, filling only its empty slots. */
export async function fillDayWithAI(day: string): Promise<void> {
  if (!guestQuota.guard()) return;
  const name = dayName(day);
  try {
    const res = await chatApi.planDay(name);
    guestQuota.record(res.quota);
    if (!res.success || !res.meals) {
      toast(res.message || 'Could not plan that day', { tone: 'error' });
      return;
    }
    const n = fillDays({ [day]: res.meals });
    toast(n ? `Planned ${n} meal${n === 1 ? '' : 's'} for ${name}` : `${name} was already full`, { tone: n ? 'success' : 'info' });
  } catch (err) {
    failed(err, 'Could not plan that day');
  }
}

/** Week planner: breakfast, lunch and dinner for `dates` from the picked vegetables. Returns true when a plan came back. */
export async function planWeekWithAI(input: { vegetables: string[]; staples: string[]; dates: string[]; overwrite: boolean }): Promise<boolean> {
  const { vegetables, staples, dates, overwrite } = input;
  if (!vegetables.length || !dates.length || !guestQuota.guard()) return false;
  try {
    const res = await chatApi.planWeek({ vegetables, staples, days: dates.map(dayName) });
    guestQuota.record(res.quota);
    if (!res.success || !Array.isArray(res.days)) {
      toast(res.message || 'Could not plan the week', { tone: 'error' });
      return false;
    }
    const days = res.days;
    const byDay: Record<string, Record<string, PlannedDish & { source: string }>> = {};
    let offered = 0;
    dates.forEach((date, i) => {
      byDay[date] = {};
      for (const slot of WEEK_SLOTS) {
        const dish = days[i]?.[slot];
        if (!dish?.name) continue;
        byDay[date][slot] = { ...dish, source: 'veg-plan' };
        offered++;
      }
    });
    const placed = fillDays(byDay, { overwrite });
    savePantry({ lastPlan: { dates, createdAt: new Date().toISOString() } });
    const kept = offered - placed;
    toast(
      placed
        ? `Planned ${placed} meals${kept > 0 ? ` · kept ${kept} you’d already planned` : ''}`
        : 'Every slot was already planned. Turn on “Replace planned meals” to redo them.',
      { tone: placed ? 'success' : 'info', action: { label: 'Meal plan', onPress: () => openPlanDay(dates[0]) } },
    );
    return true;
  } catch (err) {
    failed(err, 'Could not plan the week');
    return false;
  }
}
