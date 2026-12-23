import { Pressable, Text, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme';

type Option<T extends string> = { value: T; label: string; accessibilityLabel?: string };

type SegmentedProps<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** `compact` for small inline toggles (e.g. Metric | Imperial). */
  size?: 'regular' | 'compact';
};

/** Pill toggle between a few options; the selected one is brand-filled with black text (as on the web). */
export function Segmented<T extends string>({ options, value, onChange, size = 'regular' }: SegmentedProps<T>) {
  const { colors, radius, spacing, type } = useTheme();
  const compact = size === 'compact';

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        padding: 4,
        gap: 4,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.bgCard,
      }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) haptics.select();
              onChange(option.value);
            }}
            hitSlop={compact ? { top: 9, bottom: 9 } : undefined}
            style={({ pressed }) => ({
              flex: compact ? undefined : 1,
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: compact ? 30 : 38,
              paddingHorizontal: compact ? spacing.md : spacing.sm,
              borderRadius: radius.sm,
              backgroundColor: selected ? colors.brand : pressed ? colors.bgHover : 'transparent',
            })}>
            <Text style={[compact ? type.caption : type.button, { color: selected ? colors.onBrand : colors.textMuted }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
