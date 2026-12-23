import { Pressable, Text } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme';

type ChipProps = {
  label: string;
  emoji?: string;
  selected: boolean;
  onPress: () => void;
  /** `radio` when only one of the group can be on. */
  role?: 'checkbox' | 'radio';
  /** `danger` tints the selected state red (foods to avoid). */
  tone?: 'brand' | 'danger';
};

/** Selectable pill. */
export function Chip({ label, emoji, selected, onPress, role = 'checkbox', tone = 'brand' }: ChipProps) {
  const { colors, radius, spacing, type } = useTheme();
  const tint = tone === 'danger' ? colors.rose : colors.brandText;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 40,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? tint : colors.borderLight,
        backgroundColor: selected ? (tone === 'danger' ? `${tint}1f` : colors.brandLight) : pressed ? colors.bgHover : colors.bgCard,
      })}>
      {emoji ? <Text style={{ fontSize: 15 }}>{emoji}</Text> : null}
      <Text style={[type.caption, { fontFamily: type.bodyStrong.fontFamily, color: selected ? tint : colors.textMain }]}>{label}</Text>
    </Pressable>
  );
}
