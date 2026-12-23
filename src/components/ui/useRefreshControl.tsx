import { useState } from 'react';
import { Platform, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

/** Long enough that a quick answer doesn't make the spinner flicker. */
const MIN_SPIN_MS = 500;

/** Pull-to-refresh for a ScrollView or FlatList (`refreshControl`). `work` handles its own errors. */
export function useRefreshControl(work: () => Promise<unknown>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([work(), new Promise((resolve) => setTimeout(resolve, MIN_SPIN_MS))]);
    setRefreshing(false);
  };

  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.brand}
      colors={[colors.brand]}
      progressBackgroundColor={colors.bgPanel}
      // Android draws under the status bar; iOS insets the scroll view itself.
      progressViewOffset={Platform.OS === 'android' ? insets.top : 0}
    />
  );
}
