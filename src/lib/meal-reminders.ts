import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { addDays, dateKey, parseDateKey } from './date';
import { dayPlan, getMealPlan, MEAL_SLOTS, SLOT_EMOJI, slotMeals, type MealPlan, type MealSlot } from './meal-plan';
import { readSettings, updateSettings } from './settings';

/**
 * Meal reminders: a notification at each meal time on days when something is
 * planned and not yet ticked off ("🌙 Time for dinner — Paneer curry is on
 * your plan").
 *
 * They are local notifications, scheduled by the phone from the meal plan
 * that lives on it, so they work offline and need no server or push service.
 * The schedule is rebuilt whenever the plan or the setting changes and
 * whenever the app comes back to the front (`useMealReminders`), always for
 * the next week.
 */

/** When each meal's reminder goes off, in the phone's own time. */
export const MEAL_TIMES: Record<MealSlot, { hour: number; minute: number }> = {
  Breakfast: { hour: 8, minute: 0 },
  Lunch: { hour: 12, minute: 30 },
  Snack: { hour: 16, minute: 30 },
  Dinner: { hour: 19, minute: 0 },
};

const DAYS_AHEAD = 7;
const CHANNEL = 'meals';
const PREFIX = 'meal-';
const canNotify = Platform.OS !== 'web';

export type MealReminder = { id: string; date: string; slot: MealSlot; at: Date; title: string; body: string };

const listNames = (names: string[]): string => {
  if (names.length === 1) return `${names[0]} is on your plan.`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are on your plan.`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more are on your plan.`;
};

/** The reminders the plan calls for from `now` on: one per meal time that has a meal not yet ticked off. */
export function upcomingReminders(plan: MealPlan, now: Date = new Date()): MealReminder[] {
  const reminders: MealReminder[] = [];
  const today = dateKey(now);
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = addDays(today, i);
    const day = dayPlan(plan, date);
    for (const slot of MEAL_SLOTS) {
      const names = slotMeals(day, slot)
        .filter((m) => !m.completed)
        .map((m) => m.name);
      if (!names.length) continue;
      const at = parseDateKey(date);
      at.setHours(MEAL_TIMES[slot].hour, MEAL_TIMES[slot].minute, 0, 0);
      if (at.getTime() <= now.getTime() + 60_000) continue; // that meal time has passed
      reminders.push({
        id: `${PREFIX}${date}-${slot}`,
        date,
        slot,
        at,
        title: `${SLOT_EMOJI[slot]} Time for ${slot.toLowerCase()}`,
        body: `${listNames(names)} Tap to see it.`,
      });
    }
  }
  return reminders;
}

/* ── Scheduling ───────────────────────────────────────────────────────── */

let channel: Promise<unknown> | null = null;

const ensureChannel = async () => {
  if (Platform.OS !== 'android') return;
  channel ??= Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Meal reminders',
    importance: AndroidImportance.DEFAULT,
    sound: 'default',
  });
  await channel;
};

async function rebuild(): Promise<void> {
  if (!canNotify) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existing = scheduled.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => n.identifier);

  let wanted: MealReminder[] = [];
  if (readSettings().mealReminders && (await Notifications.getPermissionsAsync()).granted) {
    await ensureChannel();
    wanted = upcomingReminders(getMealPlan());
  }

  const keep = new Set(wanted.map((r) => r.id));
  await Promise.all(existing.filter((id) => !keep.has(id)).map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
  for (const reminder of wanted) {
    // Scheduling under the same identifier replaces the old one, so a renamed meal updates its reminder.
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: reminder.body, sound: 'default', data: { type: 'meal', date: reminder.date } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL },
    });
  }
}

let queue: Promise<void> = Promise.resolve();

/** Bring the scheduled reminders in line with the plan and the setting. Runs one at a time; safe to call often. */
export function syncMealReminders(): Promise<void> {
  queue = queue.then(rebuild).catch((error) => console.warn('[meal-reminders] could not update the reminders', error));
  return queue;
}

/**
 * Turn the reminders on or off. Turning them on asks for the notification
 * permission if needed; resolves false (and leaves them off) when it is refused.
 */
export async function setMealReminders(on: boolean): Promise<boolean> {
  if (on) {
    if (!canNotify) return false;
    try {
      await ensureChannel();
      const current = await Notifications.getPermissionsAsync();
      const granted = current.granted || (current.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
      if (!granted) return false;
    } catch {
      channel = null;
      return false;
    }
  }
  updateSettings({ mealReminders: on });
  await syncMealReminders();
  return true;
}
