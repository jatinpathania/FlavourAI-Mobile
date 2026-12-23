import { router, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/TabScreen';
import { useTheme } from '@/theme';

/** Shown in place of a screen that crashed, instead of the whole app closing. */
export function ScreenError({ error, retry }: ErrorBoundaryProps) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    console.error('[screen]', error);
  }, [error]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBase, paddingTop: insets.top, paddingBottom: insets.bottom, paddingHorizontal: spacing.lg }}>
      <EmptyState emoji="🫠" title="Something boiled over" message="This screen hit a problem. Your saved recipes and plans are safe.">
        <View style={{ alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.lg }}>
          <Button onPress={() => void retry()}>Try again</Button>
          {router.canGoBack() ? (
            <Button variant="ghost" onPress={() => router.back()}>
              Go back
            </Button>
          ) : null}
        </View>
      </EmptyState>
    </View>
  );
}
