import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Small touch feedback. Android uses the system's own haptic effects, so the phone's
 * "touch feedback" setting is respected; effects an older Android lacks do nothing.
 * Success and error toasts already buzz, so don't add one next to a `toast()`.
 */
const play = (android: Haptics.AndroidHaptics, ios: () => Promise<void>) => {
  if (Platform.OS === 'web') return;
  (Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(android) : ios()).catch(() => {});
};

export const haptics = {
  /** A choice changed: chips, segments, steppers, ticks. */
  select: () => play(Haptics.AndroidHaptics.Clock_Tick, Haptics.selectionAsync),
  success: () => play(Haptics.AndroidHaptics.Confirm, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => play(Haptics.AndroidHaptics.Reject, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  /** A long-press menu opened. */
  longPress: () => play(Haptics.AndroidHaptics.Long_Press, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
};
