import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/Toast';
import { dateKey, dayLabel } from '@/lib/date';
import { addMeal, dayPlan, isMealSlot, planRecipe, removeMeal, slotMeals, updateMeal, useMealPlan } from '@/lib/meal-plan';
import { recipeKey, useRecipes } from '@/lib/recipes';
import { useTheme } from '@/theme';

/** Add a meal to a slot (typed, or from your recipes), or edit a planned one. */
export default function PlanMealScreen() {
  const params = useLocalSearchParams<{ date?: string; slot?: string; id?: string }>();
  const day = params.date || dateKey();
  const slot = isMealSlot(params.slot) ? params.slot : 'Dinner';
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const recipes = useRecipes();
  const plan = useMealPlan();
  const existing = params.id ? slotMeals(dayPlan(plan, day), slot).find((m) => m.id === params.id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [kcal, setKcal] = useState(existing?.calories ? String(existing.calories) : '');

  const query = name.trim().toLowerCase();
  const matches = params.id ? [] : recipes.filter((r) => !query || r.name.toLowerCase().includes(query));

  const save = () => {
    if (!name.trim()) return;
    if (existing) updateMeal(day, slot, existing.id, { name, calories: kcal });
    else addMeal(day, slot, { name, calories: kcal });
    router.back();
  };

  const remove = () => {
    if (!existing) return;
    const undo = removeMeal(day, slot, existing.id);
    router.back();
    if (undo) toast(`Removed ${existing.name}`, { tone: 'info', action: { label: 'Undo', onPress: undo } });
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScreenHeader modal title={params.id ? 'Edit meal' : `Add ${slot.toLowerCase()}`} subtitle={`${dayLabel(day, dateKey())} · ${slot}`} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.md }}>
        <TextField
          value={name}
          onChangeText={setName}
          placeholder="e.g. Oats with berries"
          autoFocus={!params.id}
          maxLength={80}
          returnKeyType="done"
          onSubmitEditing={save}
          accessibilityLabel="Meal name"
        />
        <TextField
          value={kcal}
          onChangeText={(v) => setKcal(v.replace(/\D/g, '').slice(0, 4))}
          placeholder="Calories (optional)"
          keyboardType="number-pad"
          accessibilityLabel="Calories"
        />
        <Button onPress={save} disabled={!name.trim()}>
          {params.id ? 'Save changes' : `Add to ${slot.toLowerCase()}`}
        </Button>
        {existing ? (
          <Button variant="ghost" onPress={remove}>
            Remove meal
          </Button>
        ) : null}

        {matches.length ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <Text style={[type.label, { color: colors.textMuted }]}>Or pick from your recipes</Text>
            {matches.map((r) => (
              <Pressable
                key={r.key || recipeKey(r)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${r.name}${r.calories ? `, ${r.calories} calories` : ''}`}
                onPress={() => {
                  planRecipe(r, day, slot);
                  router.back();
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  padding: spacing.md,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: pressed ? colors.bgHover : colors.bgCard,
                })}>
                <Text style={{ fontSize: 24 }}>{r.emoji}</Text>
                <Text style={[type.bodyStrong, { flex: 1, color: colors.textMain }]} numberOfLines={1}>
                  {r.name}
                </Text>
                {r.calories ? <Text style={[type.caption, { color: colors.textMuted }]}>{r.calories} kcal</Text> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
