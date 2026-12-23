import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

type Variant = 'primary' | 'secondary' | 'ghost';

type ButtonProps = {
  children: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  /** Shown instead of the label while loading, e.g. "Signing in". */
  loadingLabel?: string;
  disabled?: boolean;
  /** Optional leading icon. */
  icon?: ReactNode;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

/** Primary = brand background with black text (as on the web); secondary = card; ghost = text only. */
export function Button({
  children,
  onPress,
  variant = 'primary',
  loading = false,
  loadingLabel,
  disabled = false,
  icon,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors, radius, spacing, type } = useTheme();
  const inactive = disabled || loading;

  const palette = {
    primary: { bg: colors.brand, pressed: colors.brandHover, text: colors.onBrand, border: 'transparent' },
    secondary: { bg: colors.bgCard, pressed: colors.bgHover, text: colors.textMain, border: colors.borderLight },
    ghost: { bg: 'transparent', pressed: colors.brandLight, text: colors.brandText, border: 'transparent' },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={children}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: variant === 'ghost' ? 44 : 54,
          borderRadius: radius.md,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: palette.border,
          backgroundColor: pressed ? palette.pressed : palette.bg,
          paddingHorizontal: spacing.lg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled && !loading ? 0.5 : 1,
        },
        style,
      ]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        {loading ? <ActivityIndicator size="small" color={palette.text} /> : icon}
        <Text style={[type.button, { flexShrink: 1, textAlign: 'center', color: palette.text }]}>{loading && loadingLabel ? loadingLabel : children}</Text>
      </View>
    </Pressable>
  );
}
