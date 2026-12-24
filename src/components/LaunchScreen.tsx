import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { palettes } from '@/theme';

/** The shortest time the logo stays up on launch, even when the app is ready sooner. */
export const MIN_LAUNCH_MS = 2200;

const LOGO = 180; // same as the native splash (app.json: imageWidth), so the hand-over doesn't jump
const BAR_WIDTH = 132;
const native = Platform.OS !== 'web';

type LaunchScreenProps = {
  /** Fonts are loaded and the saved session is read. */
  ready: boolean;
  /** Called once the screen has faded out. */
  onDone: () => void;
};

/**
 * The logo with a loading bar, shown over the app at launch. It takes over
 * from the native splash screen (same colour, same logo, same place), stays
 * for at least MIN_LAUNCH_MS, then fades into the app. It sits outside the
 * theme and the fonts, because it is up before either is ready.
 */
export function LaunchScreen({ ready, onDone }: LaunchScreenProps) {
  const [progress] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));
  const [breath] = useState(() => new Animated.Value(0));
  const [minElapsed, setMinElapsed] = useState(false);
  const colors = palettes.dark;

  useEffect(() => {
    // The bar fills most of the way over the minimum time; the rest waits for the app.
    Animated.timing(progress, { toValue: 0.9, duration: MIN_LAUNCH_MS, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(breath, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    pulse.start();
    const timer = setTimeout(() => setMinElapsed(true), MIN_LAUNCH_MS);
    return () => {
      clearTimeout(timer);
      pulse.stop();
    };
  }, [progress, breath]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.timing(opacity, { toValue: 0, duration: 260, useNativeDriver: native }),
    ]).start(({ finished }) => {
      if (finished) onDone();
    });
  }, [ready, minElapsed, progress, opacity, onDone]);

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Flavour AI is loading"
      onLayout={() => SplashScreen.hide()}
      style={[StyleSheet.absoluteFill, { zIndex: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgBase, opacity }]}>
      <Animated.View style={{ transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }}>
        <Image
          source={require('@/assets/images/splash-icon.png')}
          style={{ width: LOGO, height: LOGO }}
          contentFit="contain"
          accessibilityIgnoresInvertColors
        />
      </Animated.View>
      {/* Absolutely placed, so the logo stays exactly where the native splash drew it. */}
      <View
        style={{
          position: 'absolute',
          top: '50%',
          marginTop: LOGO / 2 + 28,
          width: BAR_WIDTH,
          height: 4,
          borderRadius: 2,
          overflow: 'hidden',
          backgroundColor: colors.border,
        }}>
        <Animated.View
          style={{
            width: BAR_WIDTH,
            height: 4,
            borderRadius: 2,
            backgroundColor: colors.brand,
            transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-BAR_WIDTH, 0] }) }],
          }}
        />
      </View>
    </Animated.View>
  );
}
