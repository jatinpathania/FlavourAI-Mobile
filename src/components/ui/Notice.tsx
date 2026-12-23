import { useEffect } from 'react';
import { AccessibilityInfo, Platform, Text, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme';

import { Icon } from './Icon';

type NoticeProps = {
  /** `error` for failures, `info` for neutral or good news ("New code sent"). */
  tone: 'error' | 'info';
  children: string;
};

/** Inline message under a form. Announced by screen readers when it appears. */
export function Notice({ tone, children }: NoticeProps) {
  const { colors, radius, spacing, type } = useTheme();
  const color = tone === 'error' ? colors.danger : colors.brandText;

  useEffect(() => {
    if (tone === 'error') haptics.error();
    // Android announces it through accessibilityLiveRegion, which iOS doesn't have.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(children);
  }, [tone, children]);

  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: tone === 'error' ? `${colors.danger}40` : colors.brandGlow,
        backgroundColor: tone === 'error' ? `${colors.danger}14` : colors.brandLight,
      }}>
      <Icon
        ios={tone === 'error' ? 'exclamationmark.circle' : 'checkmark.circle'}
        android={tone === 'error' ? 'error' : 'check_circle'}
        size={18}
        color={color}
        style={{ marginTop: 2 }}
      />
      <Text style={[type.caption, { flex: 1, color }]}>{children}</Text>
    </View>
  );
}
