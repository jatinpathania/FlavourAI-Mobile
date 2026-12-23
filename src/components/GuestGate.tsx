import { router } from 'expo-router';
import { useRef } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { closeGuestGate, GUEST_PROMPT_LIMIT, useGuestGateOpen } from '@/lib/guest-quota';
import { useTheme } from '@/theme';

const PERKS = [
  { ios: 'infinity', android: 'all_inclusive', label: 'Unlimited AI' },
  { ios: 'bookmark', android: 'bookmark_added', label: 'Your recipes' },
  { ios: 'calendar', android: 'calendar_month', label: 'Meal plans' },
] as const;

/** Sign-in prompt shown when a guest's free AI prompts are used up (opened via `openGuestGate`). */
export function GuestGate() {
  const open = useGuestGateOpen();
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();

  // iOS can't present the sign-in screen while this sheet is still animating away,
  // so there we navigate from onDismiss; Android can go straight away.
  const pending = useRef<'/signup' | '/login' | null>(null);

  const go = (path: '/signup' | '/login') => {
    closeGuestGate();
    if (Platform.OS === 'ios') pending.current = path;
    else router.push(path);
  };

  const onDismiss = () => {
    const path = pending.current;
    pending.current = null;
    if (path) router.push(path);
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closeGuestGate}
      onDismiss={onDismiss}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={closeGuestGate}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.overlay }}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: colors.bgPanel,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.md,
            paddingBottom: insets.bottom + spacing.xl,
            gap: spacing.lg,
          }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderLight }} />

          <View style={{ alignItems: 'center', gap: spacing.xs }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: colors.brandLight,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: spacing.sm,
              }}>
              <Icon ios="sparkles" android="auto_awesome" size={28} color={colors.brandText} />
            </View>
            <Text style={[type.label, { color: colors.brandText }]}>
              {GUEST_PROMPT_LIMIT} of {GUEST_PROMPT_LIMIT} free prompts used
            </Text>
            <Text accessibilityRole="header" style={[type.title, { color: colors.textMain, textAlign: 'center' }]}>
              Keep cooking with AI
            </Text>
            <Text style={[type.body, { color: colors.textMuted, textAlign: 'center' }]}>
              Create a free account to keep chatting, generating recipes and planning meals.
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {PERKS.map((perk) => (
              <View
                key={perk.label}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  gap: spacing.xs,
                  paddingVertical: spacing.md,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderColor: colors.brandGlow,
                  backgroundColor: colors.brandLight,
                }}>
                <Icon ios={perk.ios} android={perk.android} color={colors.brandText} />
                <Text style={[type.caption, { color: colors.textMain }]}>{perk.label}</Text>
              </View>
            ))}
          </View>

          <View style={{ gap: spacing.sm }}>
            <Button onPress={() => go('/signup')}>Create free account</Button>
            <Button variant="ghost" onPress={() => go('/login')}>
              I already have an account
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
