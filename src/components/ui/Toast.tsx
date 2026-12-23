import { useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme';

import { Icon } from './Icon';

/**
 * One short message at a time, e.g. "Saved to favourites", with an optional
 * action ("View", "Undo"). Call `toast()` from anywhere; `<Toaster />` is
 * mounted once in the root layout.
 */

type ToastTone = 'success' | 'info' | 'error';
type ToastAction = { label: string; onPress: () => void };
type ToastState = { id: number; message: string; tone: ToastTone; action?: ToastAction };

let current: ToastState | null = null;
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

// With a screen reader on, finding the action takes longer.
let screenReader = false;
if (Platform.OS !== 'web') {
  const onChange = (on: boolean) => {
    screenReader = on;
  };
  AccessibilityInfo.isScreenReaderEnabled().then(onChange, () => {});
  AccessibilityInfo.addEventListener('screenReaderChanged', onChange);
}

const set = (next: ToastState | null) => {
  current = next;
  listeners.forEach((listener) => listener());
};

export function dismissToast() {
  if (timer) clearTimeout(timer);
  timer = null;
  set(null);
}

export function toast(message: string, options: { tone?: ToastTone; action?: ToastAction } = {}) {
  if (timer) clearTimeout(timer);
  const tone = options.tone ?? 'success';
  set({ id: nextId++, message, tone, action: options.action });
  if (tone === 'success') haptics.success();
  else if (tone === 'error') haptics.error();
  // Android announces it through accessibilityLiveRegion, which iOS doesn't have.
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  // Longer when there's something to tap.
  timer = setTimeout(dismissToast, screenReader ? 10_000 : options.action ? 4500 : 2600);
}

function useToastState(): ToastState | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null,
  );
}

/** iOS shows modal screens and sheets above the app's root view, so the toast needs its own window there. */
function AboveModals({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'ios') return children;
  return <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>{children}</FullWindowOverlay>;
}

export function Toaster() {
  const state = useToastState();
  const { colors, radius, spacing, type, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const tint = state?.tone === 'error' ? colors.danger : state?.tone === 'info' ? colors.textMuted : colors.brandText;

  // The container stays mounted so the toast can animate out.
  return (
    <AboveModals>
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + spacing.sm, left: spacing.lg, right: spacing.lg }}>
        {state ? (
          <Animated.View key={state.id} entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(180)}>
            <Pressable
              // Not one accessible block: that would hide the action button from VoiceOver.
              accessible={false}
              onPress={dismissToast}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                paddingVertical: spacing.md,
                paddingLeft: spacing.lg,
                paddingRight: state.action ? spacing.sm : spacing.lg,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.borderLight,
                backgroundColor: colors.bgPanel,
                boxShadow: shadows.card,
              }}>
              <Icon
                ios={state.tone === 'error' ? 'exclamationmark.circle.fill' : state.tone === 'info' ? 'info.circle.fill' : 'checkmark.circle.fill'}
                android={state.tone === 'error' ? 'error' : state.tone === 'info' ? 'info' : 'check_circle'}
                size={20}
                color={tint}
              />
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[type.bodyStrong, { flex: 1, color: colors.textMain }]}
                numberOfLines={3}>
                {state.message}
              </Text>
              {state.action ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    state.action?.onPress();
                    dismissToast();
                  }}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    borderRadius: radius.sm,
                    backgroundColor: pressed ? colors.brandLight : 'transparent',
                  })}>
                  <Text style={[type.button, { color: colors.brandText }]}>{state.action.label}</Text>
                </Pressable>
              ) : null}
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
    </AboveModals>
  );
}
