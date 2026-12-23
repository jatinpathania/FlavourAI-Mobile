import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';
import { GOAL_MAX, GOAL_MIN, GOAL_PRESETS } from '@/lib/calories';
import { updateSettings } from '@/lib/settings';
import { useTheme } from '@/theme';

/** Pick a preset or type a goal (800–6000 kcal, as on the web). */
export function GoalSheet({ open, goal, onClose }: { open: boolean; goal: number; onClose: () => void }) {
  const { colors, radius, spacing, type } = useTheme();
  const [custom, setCustom] = useState('');
  const n = parseInt(custom, 10);
  const valid = n >= GOAL_MIN && n <= GOAL_MAX;

  const set = (value: number) => {
    updateSettings({ dailyCalorieGoal: value });
    setCustom('');
    onClose();
    toast(`Daily goal set to ${value.toLocaleString()} kcal`);
  };

  return (
    <Sheet open={open} title="Daily goal" onClose={onClose}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {GOAL_PRESETS.map((g) => (
          <Pressable
            key={g}
            accessibilityRole="button"
            accessibilityState={{ selected: g === goal }}
            onPress={() => set(g)}
            style={({ pressed }) => ({
              flexGrow: 1,
              alignItems: 'center',
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: g === goal ? colors.brand : colors.border,
              backgroundColor: g === goal ? colors.brand : pressed ? colors.bgHover : colors.bgCard,
            })}>
            <Text style={[type.button, { color: g === goal ? colors.onBrand : colors.textMain }]}>{g.toLocaleString()}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <TextInput
          value={custom}
          onChangeText={(v) => setCustom(v.replace(/\D/g, '').slice(0, 4))}
          placeholder={`Custom (${GOAL_MIN}–${GOAL_MAX})`}
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          accessibilityLabel="Custom daily goal in calories"
          style={[
            type.body,
            { flex: 1, color: colors.textMain, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgCard },
          ]}
        />
        <Button onPress={() => set(n)} disabled={!valid}>
          Set
        </Button>
      </View>
    </Sheet>
  );
}
