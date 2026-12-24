import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { toast } from '@/components/ui/Toast';
import { SUPPORT_EMAIL } from '@/lib/config';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

const FAQ = [
  {
    q: 'Where are my recipes and plans saved?',
    a: 'On this phone. Recipes, favourites, your meal plan, shopping list and calorie log stay on the device, so they are still there when you are offline. Only your account and profile are kept on our servers.',
  },
  {
    q: 'Why did the AI stop answering?',
    a: 'Guests get a few free AI prompts, and accounts have a daily allowance. Sign in to keep going, or try again tomorrow if you have reached today’s limit.',
  },
  {
    q: 'My timer didn’t ring',
    a: 'Allow notifications for Flavour AI in your phone’s settings, and check that the phone isn’t on silent or Do Not Disturb. Timers keep running when the app is closed.',
  },
  {
    q: 'The AI got a recipe wrong',
    a: 'It can make mistakes. Always check ingredients yourself if you have an allergy or a medical diet, and tell us what went wrong so we can improve it.',
  },
];

const appVersion = Constants.expoConfig?.version ?? '';

/** Help & support: quick answers and a way to reach us (from the Me tab). */
export default function SupportScreen() {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const [open, setOpen] = useState<number | null>(null);

  const details = [
    `App: Flavour AI ${appVersion}`,
    `Device: ${[Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || Platform.OS}`,
    `System: ${Device.osName ?? Platform.OS} ${Device.osVersion ?? ''}`.trim(),
    `Account: ${user?.username ? `@${user.username}` : 'guest'}`,
  ].join('\n');

  const email = async () => {
    const body = `\n\n\n——\nPlease keep these lines, they help us find the problem:\n${details}`;
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Flavour AI support')}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(url);
    } catch {
      toast(`No email app found. Write to ${SUPPORT_EMAIL}`, { tone: 'error' });
    }
  };

  const card = {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgCard,
    boxShadow: shadows.card,
  } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScreenHeader title="Help & support" subtitle="Quick answers, or write to us" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
        <View style={card}>
          <View>
            <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
              Contact us
            </Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {SUPPORT_EMAIL
                ? 'Something broken, or an idea to make the app better? We read every message.'
                : 'Email support is being set up. Please check back in the next version.'}
            </Text>
          </View>
          {SUPPORT_EMAIL ? (
            <>
              <Button onPress={email} icon={<Icon ios="envelope" android="mail" size={18} color={colors.onBrand} />}>
                Email us
              </Button>
              <Text selectable style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                {SUPPORT_EMAIL}
              </Text>
            </>
          ) : null}
        </View>

        <View style={card}>
          <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
            Common questions
          </Text>
          <View>
            {FAQ.map((item, i) => {
              const expanded = open === i;
              return (
                <View key={item.q} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    accessibilityLabel={item.q}
                    onPress={() => setOpen(expanded ? null : i)}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      minHeight: 48,
                      paddingVertical: spacing.sm,
                      opacity: pressed ? 0.6 : 1,
                    })}>
                    <Text style={[type.bodyStrong, { flex: 1, color: colors.textMain }]}>{item.q}</Text>
                    <Icon
                      ios={expanded ? 'chevron.up' : 'chevron.down'}
                      android={expanded ? 'expand_less' : 'expand_more'}
                      size={18}
                      color={colors.textMuted}
                    />
                  </Pressable>
                  {expanded ? <Text style={[type.body, { color: colors.textMuted, paddingBottom: spacing.md }]}>{item.a}</Text> : null}
                </View>
              );
            })}
          </View>
        </View>

        <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>Flavour AI {appVersion}</Text>
      </ScrollView>
    </View>
  );
}
