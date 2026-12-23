import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/components/ui/Toast';
import { haptics } from '@/lib/haptics';
import { removeMeal, SLOT_EMOJI, toggleMeal, type MealSlot, type PlannedMeal } from '@/lib/meal-plan';
import { useTheme } from '@/theme';

type SlotCardProps = { day: string; slot: MealSlot; meals: PlannedMeal[]; onRecipe: (meal: PlannedMeal) => void };

/** One meal of the day: tick to log it, tap to edit, the chef's icon for its recipe. */
export function SlotCard({ day, slot, meals, onRecipe }: SlotCardProps) {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const add = () => router.push({ pathname: '/plan-meal', params: { date: day, slot } });

  const toggle = (meal: PlannedMeal) => {
    const eaten = toggleMeal(day, slot, meal.id);
    if (eaten && meal.calories) toast(`Logged ${meal.calories} kcal`);
    else haptics.select();
  };

  const remove = (meal: PlannedMeal) => {
    const undo = removeMeal(day, slot, meal.id);
    if (undo) toast(`Removed ${meal.name}`, { tone: 'info', action: { label: 'Undo', onPress: undo } });
  };

  const card = {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgCard,
    boxShadow: shadows.card,
  } as const;

  // Empty meals stay one line each, so the whole day fits on the screen.
  if (meals.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Nothing planned for ${slot.toLowerCase()}. Add a meal`}
        onPress={add}
        style={({ pressed }) => [
          card,
          { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 60 },
          pressed && { borderColor: colors.brand, backgroundColor: colors.bgHover },
        ]}>
        <Text style={{ fontSize: 20 }}>{SLOT_EMOJI[slot]}</Text>
        <Text style={[type.bodyStrong, { flex: 1, color: colors.textMain }]}>{slot}</Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>Nothing yet</Text>
        <View style={{ width: 44, alignItems: 'center' }}>
          <Icon ios="plus" android="add" size={20} color={colors.brandText} />
        </View>
      </Pressable>
    );
  }

  return (
    <View style={[card, { gap: spacing.sm }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Text style={{ fontSize: 20 }} accessibilityElementsHidden importantForAccessibility="no">
          {SLOT_EMOJI[slot]}
        </Text>
        <Text accessibilityRole="header" style={[type.bodyStrong, { flex: 1, color: colors.textMain }]}>
          {slot}
        </Text>
        <IconButton ios="plus" android="add" label={`Add ${slot.toLowerCase()}`} onPress={add} />
      </View>

      {meals.map((meal) => (
        <View
          key={meal.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: radius.md,
            backgroundColor: meal.completed ? colors.brandLight : colors.bgBase,
          }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: meal.completed }}
            accessibilityLabel={`Eaten: ${meal.name}`}
            accessibilityHint={meal.calories ? 'Logs its calories' : undefined}
            onPress={() => toggle(meal)}
            style={{ padding: spacing.md }}>
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: meal.completed ? 0 : 2,
                borderColor: colors.textMuted,
                backgroundColor: meal.completed ? colors.brand : 'transparent',
              }}>
              {meal.completed ? <Icon ios="checkmark" android="check" size={14} color={colors.onBrand} /> : null}
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${meal.name}${meal.calories ? `, ${meal.calories} calories` : ''}${meal.uses?.length ? `, uses ${meal.uses.join(', ')}` : ''}`}
            accessibilityHint="Opens edit"
            onPress={() => router.push({ pathname: '/plan-meal', params: { date: day, slot, id: meal.id } })}
            style={({ pressed }) => ({ flex: 1, paddingVertical: spacing.sm, opacity: pressed ? 0.6 : 1 })}>
            <Text numberOfLines={2} style={[type.bodyStrong, { color: meal.completed ? colors.textMuted : colors.textMain }]}>
              {meal.emoji ? `${meal.emoji} ` : ''}
              <Text style={{ textDecorationLine: meal.completed ? 'line-through' : 'none' }}>{meal.name}</Text>
            </Text>
            {meal.calories || meal.uses?.length ? (
              <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
                {[meal.calories ? `${meal.calories} kcal` : '', meal.uses?.length ? `🥕 ${meal.uses.join(', ')}` : ''].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
          </Pressable>
          <IconButton ios="fork.knife" android="restaurant_menu" size={18} label={`Recipe for ${meal.name}`} onPress={() => onRecipe(meal)} />
          <IconButton ios="trash" android="delete" size={18} label={`Remove ${meal.name}`} onPress={() => remove(meal)} />
        </View>
      ))}
    </View>
  );
}
