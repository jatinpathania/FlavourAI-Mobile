import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { haptics } from '@/lib/haptics';
import { completeOnboarding, useOnboarded } from '@/lib/onboarding';
import { useSession } from '@/lib/session';
import { ALLERGENS, COOK_TIMES, DIETS, MAX_AVOID, readSettings, SKILLS, updateSettings, type Settings } from '@/lib/settings';
import { useTheme } from '@/theme';

type Draft = Pick<Settings, 'diet' | 'avoid' | 'skill' | 'maxCookTime'>;

const FEATURES = [
  { ios: 'sparkles', android: 'auto_awesome', title: 'Ask the kitchen AI', text: 'Tell it what’s in your fridge and get a recipe you can cook tonight.' },
  { ios: 'calendar', android: 'calendar_month', title: 'Plan your week', text: 'Meals for every day, built around your vegetables and your diet.' },
  { ios: 'flame', android: 'local_fire_department', title: 'Cook and keep track', text: 'Step-by-step cook mode with timers, and a simple calorie log.' },
] as const;

const STEP_COUNT = 4;

/**
 * Covers the app with the first-run setup until it is finished or skipped.
 * An overlay rather than a route: the navigator underneath carries on as
 * usual, so no redirect is needed when the setup closes.
 */
export function OnboardingGate() {
  const { status } = useSession();
  const onboarded = useOnboarded();
  if (onboarded || (status !== 'signedIn' && status !== 'guest')) return null;
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
      <OnboardingScreen />
    </View>
  );
}

/**
 * First-run setup, shown once after the first sign-in or "continue as guest".
 * The answers are the same kitchen settings as on the Settings screen, so
 * every AI answer fits from the start.
 */
function OnboardingScreen() {
  const { colors, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const [step, setStep] = useState(0);
  // Starts from what's saved, so someone who already set things up on this phone keeps their choices.
  const [draft, setDraft] = useState<Draft>(() => {
    const s = readSettings();
    return { diet: s.diet, avoid: s.avoid, skill: s.skill, maxCookTime: s.maxCookTime };
  });

  const name = (user?.fullName || user?.username || '').split(/\s+/)[0] ?? '';
  const last = step === STEP_COUNT - 1;

  const finish = () => {
    updateSettings(draft);
    haptics.success();
    completeOnboarding(); // the gate closes and the app is underneath
  };

  const toggleAvoid = (item: string) =>
    setDraft((d) => {
      if (d.avoid.includes(item)) return { ...d, avoid: d.avoid.filter((a) => a !== item) };
      return d.avoid.length >= MAX_AVOID ? d : { ...d, avoid: [...d.avoid, item] };
    });

  const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBase, paddingTop: insets.top + spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, minHeight: 44 }}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Step ${step + 1} of ${STEP_COUNT}`}
          style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
          {Array.from({ length: STEP_COUNT }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? colors.brand : colors.border }} />
          ))}
        </View>
        <Text
          accessibilityRole="button"
          accessibilityHint="You can set these later in Settings"
          suppressHighlighting
          onPress={completeOnboarding}
          style={[type.bodyStrong, { color: colors.textMuted, paddingVertical: spacing.sm }]}>
          Skip
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: spacing.xl, gap: spacing.xl }}>
        {step === 0 ? (
          <>
            <View style={{ gap: spacing.md }}>
              <Image
                source={require('@/assets/images/mascot.png')}
                style={{ width: 72, height: 72 }}
                contentFit="contain"
                accessibilityIgnoresInvertColors
              />
              <Heading
                title={name ? `Welcome, ${name}` : 'Welcome to Flavour.AI'}
                text="Your AI chef, in your pocket. Three quick questions and it cooks the way you do."
              />
            </View>
            <View style={{ gap: spacing.lg }}>
              {FEATURES.map((f) => (
                <View key={f.title} style={{ flexDirection: 'row', gap: spacing.md }}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.brandLight,
                    }}>
                    <Icon ios={f.ios} android={f.android} color={colors.brandText} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[type.bodyStrong, { color: colors.textMain }]}>{f.title}</Text>
                    <Text style={[type.body, { color: colors.textMuted }]}>{f.text}</Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Heading title="How do you eat?" text="The AI never suggests anything that breaks your diet." />
            <View style={chips}>
              {DIETS.map((d) => (
                <Chip
                  key={d.id}
                  role="radio"
                  emoji={d.emoji}
                  label={d.label}
                  selected={draft.diet === d.id}
                  onPress={() => setDraft((s) => ({ ...s, diet: d.id }))}
                />
              ))}
            </View>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Heading
              title="Anything to avoid?"
              text="Allergies and dislikes. Recipes and plans leave these out, but always check ingredients yourself."
            />
            <View style={chips}>
              {[...ALLERGENS, ...draft.avoid.filter((a) => !ALLERGENS.includes(a))].map((a) => (
                <Chip key={a} tone="danger" label={a} selected={draft.avoid.includes(a)} onPress={() => toggleAvoid(a)} />
              ))}
            </View>
            <Text style={[type.caption, { color: colors.textMuted }]}>Nothing to avoid? Just continue. You can add other foods in Settings.</Text>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Heading title="How do you cook?" text="This sets how much detail each step gives you, and how long recipes take." />
            <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
              {SKILLS.map((s) => (
                <SkillRow
                  key={s.id}
                  label={s.label}
                  hint={s.hint}
                  selected={draft.skill === s.id}
                  onPress={() => setDraft((d) => ({ ...d, skill: s.id }))}
                />
              ))}
            </View>
            <View style={{ gap: spacing.md }}>
              <Text style={[type.label, { color: colors.textMuted }]}>Longest cook time</Text>
              <View style={chips}>
                {COOK_TIMES.map((t) => (
                  <Chip
                    key={t.minutes}
                    role="radio"
                    label={t.label}
                    selected={draft.maxCookTime === t.minutes}
                    onPress={() => setDraft((d) => ({ ...d, maxCookTime: t.minutes }))}
                  />
                ))}
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: insets.bottom + spacing.lg }}>
        {step > 0 ? (
          <Button variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }}>
            Back
          </Button>
        ) : null}
        <Button onPress={last ? finish : () => setStep(step + 1)} style={{ flex: 2 }}>
          {last ? 'Start cooking' : step === 0 ? 'Get started' : 'Continue'}
        </Button>
      </View>
    </View>
  );
}

function Heading({ title, text }: { title: string; text: string }) {
  const { colors, spacing, type } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={[type.display, { color: colors.textMain }]}>
        {title}
      </Text>
      <Text style={[type.body, { color: colors.textMuted }]}>{text}</Text>
    </View>
  );
}

function SkillRow({ label, hint, selected, onPress }: { label: string; hint: string; selected: boolean; onPress: () => void }) {
  const { colors, radius, spacing, type } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}. ${hint}`}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => ({
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: selected ? colors.brand : colors.border,
        backgroundColor: selected ? colors.brandLight : pressed ? colors.bgHover : colors.bgCard,
      })}>
      <Text style={[type.bodyStrong, { color: colors.textMain }]}>{label}</Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{hint}</Text>
    </Pressable>
  );
}
