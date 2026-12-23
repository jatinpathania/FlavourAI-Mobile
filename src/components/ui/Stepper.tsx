import { Pressable, Text, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme';

import { Icon } from './Icon';

type StepperProps = { value: number; onChange: (n: number) => void; min: number; max: number; label: string; accessibilityLabel?: string };

/** − value + control (e.g. servings), adjustable by screen readers too. */
export function Stepper({ value, onChange, min, max, label, accessibilityLabel = 'Servings' }: StepperProps) {
  const { colors, radius, spacing, type } = useTheme();
  const button = (delta: -1 | 1) => {
    const disabled = delta < 0 ? value <= min : value >= max;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${delta < 0 ? 'Less' : 'More'}: ${accessibilityLabel}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          haptics.select();
          onChange(value + delta);
        }}
        hitSlop={6}
        style={({ pressed }) => ({
          width: 34,
          height: 34,
          borderRadius: radius.sm,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: pressed ? colors.bgHover : 'transparent',
          opacity: disabled ? 0.3 : 1,
        })}>
        <Icon ios={delta < 0 ? 'minus' : 'plus'} android={delta < 0 ? 'remove' : 'add'} size={18} color={colors.textMain} />
      </Pressable>
    );
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment' && value < max) onChange(value + 1);
        if (e.nativeEvent.actionName === 'decrement' && value > min) onChange(value - 1);
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        padding: 2,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.bgCard,
      }}>
      {button(-1)}
      <Text style={[type.bodyStrong, { minWidth: 88, textAlign: 'center', color: colors.textMain, fontVariant: ['tabular-nums'] }]}>
        {label}
      </Text>
      {button(1)}
    </View>
  );
}
