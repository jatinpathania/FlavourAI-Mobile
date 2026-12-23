import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { AIAvatar } from './MessageBubble';

function Dot({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 320 }), withTiming(0, { duration: 320 })), -1, false),
    );
  }, [delay, lift]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.4 + lift.value * 0.6,
    transform: [{ translateY: -3 * lift.value }],
  }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.brand }, style]} />;
}

/** "Cooking up an answer…" while the AI replies. */
export function TypingIndicator() {
  const { colors, radius, spacing, type } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel="The kitchen AI is writing a reply"
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', gap: spacing.sm }}>
      <AIAvatar />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderRadius: radius.xl,
          borderTopLeftRadius: 4,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.bgCard,
        }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Dot delay={0} />
          <Dot delay={150} />
          <Dot delay={300} />
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>Cooking up an answer…</Text>
      </View>
    </View>
  );
}
