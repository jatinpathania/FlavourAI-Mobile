import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { TabScreen } from '@/components/ui/TabScreen';
import { toast } from '@/components/ui/Toast';
import { sendChat, useChatBusy } from '@/features/chat/chat-store';
import { fillDayWithAI } from '@/features/plan/ai-plan';
import { setPlanDay, usePlanDay } from '@/features/plan/plan-day';
import { SlotCard } from '@/features/plan/SlotCard';
import { addDays, dateKey, dayLabel, dayName, parseDateKey, weekOf } from '@/lib/date';
import { guestQuota } from '@/lib/guest-quota';
import { haptics } from '@/lib/haptics';
import {
  dayCalories,
  dayMeals,
  dayPlan,
  ingredientsForDays,
  MEAL_SLOTS,
  recipeForMeal,
  slotMeals,
  useMealPlan,
  type PlannedMeal,
} from '@/lib/meal-plan';
import { setMealReminders } from '@/lib/meal-reminders';
import { goToTab } from '@/lib/navigation';
import { addShoppingItems, recipeKey, useRecipes } from '@/lib/recipes';
import { useSettings } from '@/lib/settings';
import { useNow } from '@/lib/use-now';
import { useTheme } from '@/theme';

const BARS_HEIGHT = 90;
const shortDate = (key: string) => parseDateKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Meals by date, one week at a time (web: app/kitchen/meal-plan). */
export default function PlanScreen() {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const plan = useMealPlan();
  const recipes = useRecipes();
  const settings = useSettings();
  const chatBusy = useChatBusy();
  const today = dateKey(new Date(useNow(60_000)));
  const selected = usePlanDay() ?? today;
  /** The day being planned by AI, so the button only spins on that day. */
  const [filling, setFilling] = useState<string | null>(null);

  const turnOnReminders = async () => {
    const ok = await setMealReminders(true);
    toast(ok ? 'Meal reminders are on' : 'Allow notifications for Flavour AI in your phone’s settings to get meal reminders.', {
      tone: ok ? 'success' : 'error',
    });
  };

  const week = weekOf(selected);
  const thisWeek = week.includes(today);
  const day = dayPlan(plan, selected);
  const kcal = dayCalories(day);

  const weekMeals = week.flatMap((k) => dayMeals(dayPlan(plan, k)));
  const eaten = weekMeals.filter((m) => m.completed).length;
  const weekKcal = week.map((k) => dayCalories(dayPlan(plan, k)));
  const goal = settings.dailyCalorieGoal || 2000;
  const maxKcal = Math.max(goal, ...weekKcal);

  const moveWeek = (by: -1 | 1) => {
    const next = weekOf(addDays(week[0], by * 7));
    setPlanDay(next.includes(today) ? null : next[0]);
  };

  const fill = async () => {
    if (filling) return;
    setFilling(selected);
    await fillDayWithAI(selected);
    setFilling(null);
  };

  const openRecipe = (meal: PlannedMeal) => {
    const recipe = recipeForMeal(meal, recipes);
    if (recipe) {
      router.push({ pathname: '/recipe/[key]', params: { key: recipe.key || recipeKey(recipe) } });
      return;
    }
    if (chatBusy) {
      toast('The kitchen AI is still answering. Try again in a moment.', { tone: 'info' });
      return;
    }
    if (!guestQuota.guard()) return;
    goToTab('/');
    void sendChat(`Give me a recipe for ${meal.name}${meal.uses?.length ? ` using ${meal.uses.join(', ')}` : ''}`);
  };

  const shopWeek = () => {
    const { ingredients, meals, matched } = ingredientsForDays(plan, week, recipes);
    if (!meals) return toast('Nothing planned this week yet', { tone: 'info' });
    if (!ingredients.length) return toast('No saved recipes match these meals', { tone: 'info' });
    const added = addShoppingItems(ingredients, 'Meal plan');
    toast(added ? `${added} item${added === 1 ? '' : 's'} from ${matched} meal${matched === 1 ? '' : 's'} added` : 'Already on your list', {
      tone: added ? 'success' : 'info',
      action: { label: 'Open', onPress: () => router.push('/shopping') },
    });
  };

  const card = {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgCard,
    boxShadow: shadows.card,
  } as const;

  return (
    <TabScreen title="Meal plan">
      {/* Offered once there is something to be reminded of; it goes away when turned on (Settings turns it off again). */}
      {Platform.OS !== 'web' && !settings.mealReminders && weekMeals.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Turn on meal reminders"
          accessibilityHint="Sends a notification at meal times when something is planned"
          onPress={turnOnReminders}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: pressed ? colors.brand : colors.brandGlow,
            backgroundColor: colors.brandLight,
          })}>
          <Icon ios="bell" android="notifications" color={colors.brandText} />
          <Text style={[type.caption, { flex: 1, color: colors.textMain }]}>Get a reminder when it’s time for a planned meal</Text>
          <Text style={[type.button, { color: colors.brandText }]}>Turn on</Text>
        </Pressable>
      ) : null}
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton ios="chevron.left" android="chevron_left" label="Previous week" onPress={() => moveWeek(-1)} />
          <Pressable accessibilityRole="button" accessibilityHint="Goes back to today" onPress={() => setPlanDay(null)} hitSlop={8}>
            <Text style={[type.bodyStrong, { color: colors.textMain }]}>
              {thisWeek ? 'This week' : `${shortDate(week[0])} – ${shortDate(week[6])}`}
            </Text>
          </Pressable>
          <IconButton ios="chevron.right" android="chevron_right" label="Next week" onPress={() => moveWeek(1)} />
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {week.map((k) => {
            const on = k === selected;
            const date = parseDateKey(k);
            const d = dayPlan(plan, k);
            const filled = MEAL_SLOTS.filter((s) => slotMeals(d, s).length);
            const count = dayMeals(d).length;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${k === today ? 'Today, ' : ''}${dayName(k)} ${shortDate(k)}, ${count} meal${count === 1 ? '' : 's'}`}
                onPress={() => {
                  haptics.select();
                  setPlanDay(k === today ? null : k);
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  alignItems: 'center',
                  gap: 2,
                  paddingVertical: spacing.sm,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: on || k === today ? colors.brand : colors.border,
                  backgroundColor: on ? colors.brand : pressed ? colors.bgHover : colors.bgCard,
                })}>
                <Text maxFontSizeMultiplier={1.1} numberOfLines={1} style={[type.caption, { fontSize: 11, color: on ? colors.onBrand : colors.textMuted }]}>
                  {date.toLocaleDateString(undefined, { weekday: 'short' })}
                </Text>
                <Text maxFontSizeMultiplier={1.2} style={[type.heading, { color: on ? colors.onBrand : colors.textMain }]}>{date.getDate()}</Text>
                <View style={{ flexDirection: 'row', gap: 3 }}>
                  {MEAL_SLOTS.map((s) => (
                    <View
                      key={s}
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 3,
                        opacity: on && !filled.includes(s) ? 0.25 : 1,
                        backgroundColor: on ? colors.onBrand : filled.includes(s) ? colors.brand : colors.borderLight,
                      }}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
              {dayLabel(selected, today)}
            </Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>{kcal ? `${kcal.toLocaleString()} kcal planned` : 'Nothing planned yet'}</Text>
          </View>
          <Button
            onPress={fill}
            loading={filling === selected}
            loadingLabel="Planning"
            disabled={filling !== null || MEAL_SLOTS.every((s) => slotMeals(day, s).length)}
            accessibilityHint="Plans only the empty meals of this day"
            icon={<Icon ios="wand.and.stars" android="auto_awesome" size={16} color={colors.onBrand} />}
            style={{ minHeight: 44 }}>
            Fill with AI
          </Button>
        </View>
        {MEAL_SLOTS.map((slot) => (
          <SlotCard key={`${selected}-${slot}`} day={selected} slot={slot} meals={slotMeals(day, slot)} onRecipe={openRecipe} />
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Week planner. Plan meals from the vegetables you have"
        onPress={() => router.push('/week-planner')}
        style={({ pressed }) => [card, { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderColor: pressed ? colors.brand : colors.border }]}>
        <Text style={{ fontSize: 32 }} accessibilityElementsHidden importantForAccessibility="no">
          🥕
        </Text>
        <View style={{ flex: 1 }}>
          <Text style={[type.bodyStrong, { color: colors.textMain }]}>Plan the week from my vegetables</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>Pick what’s in the fridge; AI plans up to 7 days</Text>
        </View>
        <Icon ios="chevron.right" android="chevron_right" color={colors.textMuted} />
      </Pressable>

      <View style={[card, { gap: spacing.lg }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
          <ProgressRing value={weekMeals.length ? eaten / weekMeals.length : 0} size={76} stroke={8} label={`${eaten} of ${weekMeals.length} planned meals eaten`}>
            <Text maxFontSizeMultiplier={1.2} style={[type.heading, { color: colors.textMain }]}>{eaten}</Text>
            <Text maxFontSizeMultiplier={1.2} style={[type.caption, { fontSize: 11, color: colors.textMuted }]}>of {weekMeals.length}</Text>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Text style={[type.label, { color: colors.textMuted }]}>{thisWeek ? 'This week' : 'That week'}</Text>
            <Text style={[type.bodyStrong, { color: colors.textMain }]}>
              {weekMeals.length ? `${Math.round((eaten / weekMeals.length) * 100)}% eaten` : 'Nothing planned'}
            </Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>Tick a meal to log its calories</Text>
          </View>
        </View>

        <View style={{ gap: spacing.sm }}>
          <Text style={[type.label, { color: colors.textMuted }]}>Planned kcal</Text>
          <View style={{ height: BARS_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, right: 0, bottom: (goal / maxKcal) * BARS_HEIGHT, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.borderLight }}
            />
            {week.map((k, i) => (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={`${dayName(k)}: ${weekKcal[i]} calories planned`}
                onPress={() => setPlanDay(k === today ? null : k)}
                style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                <View
                  style={{
                    height: Math.max(weekKcal[i] ? 6 : 3, (weekKcal[i] / maxKcal) * BARS_HEIGHT),
                    borderRadius: 6,
                    backgroundColor: weekKcal[i] > goal ? colors.rose : k === selected ? colors.brand : colors.brandGlow,
                  }}
                />
              </Pressable>
            ))}
          </View>
        </View>

        <Button variant="secondary" onPress={shopWeek} icon={<Icon ios="cart.badge.plus" android="add_shopping_cart" size={18} color={colors.textMain} />}>
          Shop this week
        </Button>
      </View>
    </TabScreen>
  );
}
