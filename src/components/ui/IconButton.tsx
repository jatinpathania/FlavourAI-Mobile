import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';

type IconProps = Parameters<typeof Icon>[0];

type IconButtonProps = {
  ios: IconProps['ios'];
  android: IconProps['android'];
  /** Read by screen readers; required because there is no visible text. */
  label: string;
  onPress: () => void;
  /** `plain` = no background; `outline` = bordered square; `overlay` = dark round button for photos. */
  variant?: 'plain' | 'outline' | 'overlay';
  /** Highlighted (e.g. favourited). */
  active?: boolean;
  activeColor?: string;
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  ios,
  android,
  label,
  onPress,
  variant = 'plain',
  active = false,
  activeColor,
  size = 20,
  disabled = false,
  style,
}: IconButtonProps) {
  const { colors, radius } = useTheme();
  const tint = active ? (activeColor ?? colors.brandText) : variant === 'overlay' ? '#ffffff' : colors.textMuted;
  const box = size + 24;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: box,
          height: box,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: variant === 'outline' ? radius.md : box / 2,
          opacity: disabled ? 0.4 : 1,
        },
        variant === 'outline' && {
          borderWidth: 1,
          borderColor: active ? (activeColor ?? colors.brand) : colors.borderLight,
          backgroundColor: pressed ? colors.bgHover : 'transparent',
        },
        variant === 'overlay' && { backgroundColor: pressed ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.4)' },
        variant === 'plain' && pressed && { backgroundColor: colors.bgHover },
        style,
      ]}>
      <Icon ios={ios} android={android} size={size} color={tint} />
    </Pressable>
  );
}
