import type { ComponentProps, ReactNode } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

type TabScreenProps = {
  title: string;
  subtitle?: string;
  /** Pull-to-refresh, from `useRefreshControl`. */
  refreshControl?: ComponentProps<typeof ScrollView>['refreshControl'];
  children?: ReactNode;
};

/** Scrollable tab page with a large title. */
export function TabScreen({ title, subtitle, refreshControl, children }: TabScreenProps) {
  const { colors, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      refreshControl={refreshControl}
      style={{ flex: 1, backgroundColor: colors.bgBase }}
      // iOS insets the scroll view for the status bar and the tab bar itself; Android needs the top inset by hand.
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + spacing.lg,
        paddingBottom: spacing.xxl,
        paddingHorizontal: spacing.lg,
        gap: spacing.xl,
      }}>
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.textMain }]}>
          {title}
        </Text>
        {subtitle ? <Text style={[type.body, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {children}
    </ScrollView>
  );
}

type EmptyStateProps = { emoji: string; title: string; message: string; children?: ReactNode };

/** Centered "nothing here yet" block. */
export function EmptyState({ emoji, title, message, children }: EmptyStateProps) {
  const { colors, spacing, type } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.xxxl }}>
      <Text style={{ fontSize: 48 }} accessibilityElementsHidden importantForAccessibility="no">
        {emoji}
      </Text>
      <Text style={[type.heading, { color: colors.textMain, textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.body, { color: colors.textMuted, textAlign: 'center', maxWidth: 300 }]}>{message}</Text>
      {children}
    </View>
  );
}
