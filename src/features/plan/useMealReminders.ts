import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { useMealPlan } from '@/lib/meal-plan';
import { syncMealReminders } from '@/lib/meal-reminders';
import { goToTab } from '@/lib/navigation';
import { useSettings } from '@/lib/settings';

import { setPlanDay } from './plan-day';

/** A meal reminder was tapped: open the plan on that day. */
function openFromReminder(response: Notifications.NotificationResponse | null): boolean {
  const data = response?.notification.request.content.data as { type?: unknown; date?: unknown } | undefined;
  if (data?.type !== 'meal') return false;
  if (typeof data.date === 'string') setPlanDay(data.date);
  goToTab('/plan');
  return true;
}

/**
 * Mount once in the app (the tabs layout). Keeps the meal reminders in step with the plan and the
 * setting, refreshes them when the app comes back to the front (the schedule only reaches a week
 * ahead), and opens the plan when a reminder is tapped.
 */
export function useMealReminders(): void {
  const plan = useMealPlan();
  const enabled = useSettings().mealReminders;

  useEffect(() => {
    // Several edits in a row (an AI plan fills a week at once) become one rebuild.
    const timer = setTimeout(() => void syncMealReminders(), 800);
    return () => clearTimeout(timer);
  }, [plan, enabled]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncMealReminders();
    });
    // The tap that started the app, then any tap while it runs.
    if (openFromReminder(Notifications.getLastNotificationResponse())) Notifications.clearLastNotificationResponse();
    const taps = Notifications.addNotificationResponseReceivedListener(openFromReminder);
    return () => {
      appState.remove();
      taps.remove();
    };
  }, []);
}
