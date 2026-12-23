import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';
import { addDays, dateKey, dayLabel } from '@/lib/date';
import { MEAL_SLOTS, planRecipe, SLOT_EMOJI, slotForRecipe, type MealSlot } from '@/lib/meal-plan';
import type { Recipe } from '@/lib/recipes';
import { useTheme } from '@/theme';

import { openPlanDay } from './plan-day';

const DAYS_AHEAD = 14;

/** Pick a day and a meal for a recipe. Mount it only while open, so it starts from today each time. */
export function PlanRecipeSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const { colors, spacing, type } = useTheme();
  const [today] = useState(() => dateKey());
  const [day, setDay] = useState(today);
  const [slot, setSlot] = useState<MealSlot>(() => slotForRecipe(recipe));

  const add = () => {
    planRecipe(recipe, day, slot);
    onClose();
    toast(`Added to ${slot.toLowerCase()} · ${dayLabel(day, today)}`, { action: { label: 'View', onPress: () => openPlanDay(day) } });
  };

  return (
    <Sheet open title="Add to meal plan" onClose={onClose}>
      <View style={{ gap: spacing.sm }}>
        <Text style={[type.label, { color: colors.textMuted }]}>Day</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -spacing.xl }}
          contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.xl }}>
          {Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)).map((d) => (
            <Chip key={d} role="radio" label={dayLabel(d, today)} selected={d === day} onPress={() => setDay(d)} />
          ))}
        </ScrollView>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Text style={[type.label, { color: colors.textMuted }]}>Meal</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {MEAL_SLOTS.map((s) => (
            <Chip key={s} role="radio" emoji={SLOT_EMOJI[s]} label={s} selected={s === slot} onPress={() => setSlot(s)} />
          ))}
        </View>
      </View>
      <Button onPress={add}>Add to plan</Button>
    </Sheet>
  );
}
