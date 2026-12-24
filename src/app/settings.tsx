import { useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Segmented } from '@/components/ui/Segmented';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/Toast';
import { GoalSheet } from '@/features/calories/GoalSheet';
import { haptics } from '@/lib/haptics';
import { MEAL_TIMES, setMealReminders } from '@/lib/meal-reminders';
import { resetKitchen } from '@/lib/reset-kitchen';
import { ALLERGENS, AVOID_MAX_LENGTH, COOK_TIMES, DIETS, MAX_AVOID, SKILLS, updateSettings, useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';

const clock = ({ hour, minute }: { hour: number; minute: number }) =>
  `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`;
/** "8 am, 12:30 pm, 4:30 pm and 7 pm" */
const REMINDER_TIMES = Object.values(MEAL_TIMES)
  .map(clock)
  .join(', ')
  .replace(/, ([^,]*)$/, ' and $1');

/** Kitchen preferences (web: app/kitchen/settings). Every AI call sends diet, avoid, skill, units and cook time. */
export default function SettingsScreen() {
  const theme = useTheme();
  const { colors, radius, spacing, type } = theme;
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const [goalOpen, setGoalOpen] = useState(false);
  const [food, setFood] = useState('');

  const avoid = settings.avoid;
  const custom = avoid.filter((a) => !ALLERGENS.includes(a));

  const toggleAvoid = (item: string) => {
    if (avoid.includes(item)) {
      updateSettings({ avoid: avoid.filter((a) => a !== item) });
      return;
    }
    if (avoid.length >= MAX_AVOID) {
      toast(`You can avoid up to ${MAX_AVOID} foods. Remove one first.`, { tone: 'info' });
      return;
    }
    updateSettings({ avoid: [...avoid, item] });
  };

  const addFood = () => {
    const name = food.trim();
    if (!name) return;
    const known = [...ALLERGENS, ...avoid].find((a) => a.toLowerCase() === name.toLowerCase());
    if (!known || !avoid.includes(known)) toggleAvoid(known ?? name);
    setFood('');
  };

  const toggleReminders = async (on: boolean) => {
    const ok = await setMealReminders(on);
    if (on && !ok) toast('Allow notifications for Flavour AI in your phone’s settings to get meal reminders.', { tone: 'error' });
  };

  const confirmReset = () =>
    Alert.alert(
      'Clear all kitchen data?',
      'This removes your recipes, favourites, shopping list, meal plan, calorie and cooking history, timers and these settings from this phone. Your account is untouched. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear it',
          style: 'destructive',
          onPress: () => {
            resetKitchen();
            toast('Kitchen data cleared', { tone: 'info' });
          },
        },
      ],
    );

  const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } as const;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScreenHeader title="Settings" subtitle="Tune how FlavourAI cooks with you" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
        <Section title="Diet" hint="The AI never suggests anything that breaks it.">
          <View style={chips}>
            {DIETS.map((d) => (
              <Chip key={d.id} role="radio" emoji={d.emoji} label={d.label} selected={settings.diet === d.id} onPress={() => updateSettings({ diet: d.id })} />
            ))}
          </View>
        </Section>

        <Section title="Foods to avoid" hint="Allergies and dislikes. AI recipes and plans leave these out, but always check ingredients yourself.">
          <View style={chips}>
            {[...ALLERGENS, ...custom].map((a) => (
              <Chip key={a} tone="danger" label={a} selected={avoid.includes(a)} onPress={() => toggleAvoid(a)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <TextField
                value={food}
                onChangeText={setFood}
                placeholder="Add another food"
                maxLength={AVOID_MAX_LENGTH}
                returnKeyType="done"
                onSubmitEditing={addFood}
                accessibilityLabel="Add a food to avoid"
              />
            </View>
            <Button variant="secondary" onPress={addFood} disabled={!food.trim()}>
              Add
            </Button>
          </View>
        </Section>

        <Section title="Cooking confidence" hint="Changes how much detail each step gives you.">
          <View style={{ gap: spacing.sm }}>
            {SKILLS.map((s) => {
              const on = settings.skill === s.id;
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${s.label}. ${s.hint}`}
                  onPress={() => {
                    haptics.select();
                    updateSettings({ skill: s.id });
                  }}
                  style={({ pressed }) => ({
                    padding: spacing.md,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: on ? colors.brand : colors.border,
                    backgroundColor: on ? colors.brandLight : pressed ? colors.bgHover : 'transparent',
                  })}>
                  <Text style={[type.bodyStrong, { color: colors.textMain }]}>{s.label}</Text>
                  <Text style={[type.caption, { color: colors.textMuted }]}>{s.hint}</Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Longest cook time" hint="The AI prefers recipes under this.">
          <View style={chips}>
            {COOK_TIMES.map((t) => (
              <Chip key={t.minutes} role="radio" label={t.label} selected={settings.maxCookTime === t.minutes} onPress={() => updateSettings({ maxCookTime: t.minutes })} />
            ))}
          </View>
        </Section>

        <Section title="Units" hint="How quantities are shown in recipes.">
          <Segmented
            options={[
              { value: 'metric', label: 'Metric (g, ml)' },
              { value: 'imperial', label: 'Imperial (oz)' },
            ]}
            value={settings.units}
            onChange={(units) => updateSettings({ units })}
          />
        </Section>

        <Section title="Kitchen" hint="Your daily goal and cook mode.">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Daily calorie goal, ${settings.dailyCalorieGoal} calories. Change`}
            onPress={() => setGoalOpen(true)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
            <Text style={[type.bodyStrong, { flex: 1, color: colors.textMain }]}>Daily calorie goal</Text>
            <Text style={[type.bodyStrong, { color: colors.brandText }]}>{settings.dailyCalorieGoal.toLocaleString()} kcal</Text>
            <Icon ios="chevron.right" android="chevron_right" size={18} color={colors.textMuted} />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Text style={[type.bodyStrong, { color: colors.textMain }]}>Start step timers automatically</Text>
              <Text style={[type.caption, { color: colors.textMuted }]}>When you reach a step with a time in cook mode</Text>
            </View>
            <Switch
              accessibilityLabel="Start step timers automatically"
              value={settings.autoStepTimers}
              onValueChange={(autoStepTimers) => updateSettings({ autoStepTimers })}
              trackColor={{ true: colors.brand, false: colors.borderLight }}
              thumbColor="#ffffff"
              ios_backgroundColor={colors.borderLight}
            />
          </View>
        </Section>

        <Section title="Notifications" hint="Kitchen timers always ring when they finish.">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Text style={[type.bodyStrong, { color: colors.textMain }]}>Meal reminders</Text>
              <Text style={[type.caption, { color: colors.textMuted }]}>
                A nudge at {REMINDER_TIMES} when a meal is on your plan
              </Text>
            </View>
            <Switch
              accessibilityLabel="Meal reminders"
              value={settings.mealReminders}
              onValueChange={toggleReminders}
              trackColor={{ true: colors.brand, false: colors.borderLight }}
              thumbColor="#ffffff"
              ios_backgroundColor={colors.borderLight}
            />
          </View>
        </Section>

        <Section title="Appearance">
          <Segmented
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
            ]}
            value={theme.scheme}
            onChange={theme.setScheme}
          />
        </Section>

        <Section title="Your data" hint="Recipes, plans and logs live only on this phone.">
          <Button variant="secondary" onPress={confirmReset} icon={<Icon ios="trash" android="delete" size={18} color={colors.danger} />}>
            Clear kitchen data
          </Button>
        </Section>
      </ScrollView>

      <GoalSheet open={goalOpen} goal={settings.dailyCalorieGoal} onClose={() => setGoalOpen(false)} />
    </KeyboardAvoidingView>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const { colors, radius, spacing, type, shadows } = useTheme();
  return (
    <View
      style={{
        gap: spacing.md,
        padding: spacing.lg,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.bgCard,
        boxShadow: shadows.card,
      }}>
      <View>
        <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
          {title}
        </Text>
        {hint ? <Text style={[type.caption, { color: colors.textMuted }]}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}
