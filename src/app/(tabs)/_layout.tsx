import { NativeTabs } from 'expo-router/native-tabs';

import { useMealReminders } from '@/features/plan/useMealReminders';
import { useRecipePhotoLookups } from '@/lib/recipe-photos';
import { useTimerTicker } from '@/lib/timers';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const { colors, fonts } = useTheme();
  // Saved recipes without a photo get one in the background, whichever tab is open.
  useRecipePhotoLookups();
  // Finishes kitchen timers that ran out, and says so in the app.
  useTimerTicker();
  // Meal-time notifications follow the meal plan.
  useMealReminders();

  return (
    <NativeTabs
      backgroundColor={colors.bgPanel}
      tintColor={colors.brandText}
      iconColor={{ default: colors.textMuted, selected: colors.brandText }}
      labelStyle={{
        default: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 11 },
        selected: { color: colors.brandText, fontFamily: fonts.bold, fontSize: 11 },
      }}
      indicatorColor={colors.brandLight}
      rippleColor={colors.bgHover}
      badgeBackgroundColor={colors.brand}
      badgeTextColor={colors.onBrand}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' }}
          md="forum"
        />
        <NativeTabs.Trigger.Label>Chat</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="recipes">
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="menu_book" />
        <NativeTabs.Trigger.Label>Recipes</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="plan">
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
        <NativeTabs.Trigger.Label>Plan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calories">
        <NativeTabs.Trigger.Icon sf={{ default: 'flame', selected: 'flame.fill' }} md="local_fire_department" />
        <NativeTabs.Trigger.Label>Calories</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          md="account_circle"
        />
        <NativeTabs.Trigger.Label>Me</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
