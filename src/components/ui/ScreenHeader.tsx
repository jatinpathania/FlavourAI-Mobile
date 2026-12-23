import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { IconButton } from './IconButton';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** `modal` puts a close button on the right (iOS shows modals as a sheet, so no status bar inset there). */
  modal?: boolean;
  children?: ReactNode;
};

/** Title bar for screens above the tabs. `children` go on the right. */
export function ScreenHeader({ title, subtitle, modal = false, children }: ScreenHeaderProps) {
  const { colors, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingTop: modal && Platform.OS === 'ios' ? spacing.lg : insets.top + spacing.sm,
        paddingLeft: modal ? spacing.lg : spacing.sm,
        paddingRight: spacing.md,
        paddingBottom: spacing.sm,
      }}>
      {modal ? null : <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => router.back()} />}
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.textMain }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {children}
      {modal ? <IconButton ios="xmark" android="close" label="Close" onPress={() => router.back()} /> : null}
    </View>
  );
}
