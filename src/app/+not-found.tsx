import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/TabScreen';
import { useTheme } from '@/theme';

/** A link to a screen that doesn't exist. */
export default function NotFoundScreen() {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBase, paddingTop: insets.top, paddingBottom: insets.bottom, paddingHorizontal: spacing.lg }}>
      <EmptyState emoji="🧭" title="Nothing at this link" message="It may be old, or mistyped.">
        <Button onPress={() => router.replace('/')} style={{ marginTop: spacing.lg }}>
          Go to the kitchen
        </Button>
      </EmptyState>
    </View>
  );
}
