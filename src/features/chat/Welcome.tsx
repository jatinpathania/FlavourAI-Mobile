import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { RecipePhoto } from '@/features/recipes/RecipePhoto';
import { suggestionsFor } from '@/lib/recipes';
import { useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';

type IconProps = Parameters<typeof Icon>[0];

const STARTERS: { ios: IconProps['ios']; android: IconProps['android']; label: string; prompt: string }[] = [
  { ios: 'leaf', android: 'eco', label: 'Use my leftovers', prompt: 'I have chicken, rice and spinach. What can I make in 20 minutes?' },
  { ios: 'bolt', android: 'bolt', label: 'High protein', prompt: 'A high-protein dinner under 500 calories' },
  { ios: 'timer', android: 'timer', label: '15-min meal', prompt: 'Something tasty I can make in 15 minutes' },
  { ios: 'carrot', android: 'spa', label: 'Veggie tonight', prompt: 'An easy vegetarian dinner idea' },
];

type WelcomeProps = {
  name: string;
  /** Rotates the "Picked for you" samples once a day. */
  daySalt: number;
  onPrompt: (prompt: string) => void;
};

/** The empty chat: a greeting, one-tap starter questions, and sample recipes (web: Welcome). */
export function Welcome({ name, daySalt, onPrompt }: WelcomeProps) {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const settings = useSettings();
  const picks = suggestionsFor(settings.diet, 4, daySalt);

  return (
    <View style={{ gap: spacing.xl, paddingBottom: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.xs, paddingTop: spacing.md }}>
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.brandLight,
            borderWidth: 1,
            borderColor: colors.brandGlow,
            marginBottom: spacing.md,
          }}>
          <Image source={require('@/assets/images/mascot.png')} style={{ width: 64, height: 64 }} contentFit="contain" />
        </View>
        <Text accessibilityRole="header" style={[type.title, { color: colors.textMain, textAlign: 'center' }]}>
          What are we cooking{name ? `, ${name}` : ''}?
        </Text>
        <Text style={[type.body, { color: colors.textMuted }]}>Ingredients in, recipe out.</Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {STARTERS.map((s) => (
          <Pressable
            key={s.label}
            accessibilityRole="button"
            accessibilityHint={`Asks: ${s.prompt}`}
            onPress={() => onPrompt(s.prompt)}
            style={({ pressed }) => ({
              flexBasis: '48%',
              flexGrow: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              padding: spacing.md,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: pressed ? colors.brand : colors.border,
              backgroundColor: pressed ? colors.bgHover : colors.bgCard,
              boxShadow: shadows.card,
            })}>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: radius.sm,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.brandLight,
              }}>
              <Icon ios={s.ios} android={s.android} size={16} color={colors.brandText} />
            </View>
            <Text style={[type.caption, { flex: 1, color: colors.textMain, fontFamily: type.bodyStrong.fontFamily }]}>{s.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={[type.label, { color: colors.textMuted }]}>Picked for you</Text>
          <Text
            accessibilityRole="link"
            onPress={() => router.navigate('/recipes')}
            suppressHighlighting
            style={[type.caption, { color: colors.brandText, fontFamily: type.button.fontFamily }]}>
            All recipes
          </Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg }}
          style={{ marginHorizontal: -spacing.lg }}>
          {picks.map((r) => (
            <Pressable
              key={r.key}
              accessibilityRole="button"
              accessibilityLabel={`${r.name}, ${r.time}, ${r.calories} calories`}
              onPress={() => router.push({ pathname: '/recipe/[key]', params: { key: r.key } })}
              style={({ pressed }) => ({
                width: 168,
                borderRadius: radius.lg,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: pressed ? colors.brand : colors.border,
                backgroundColor: colors.bgCard,
              })}>
              <RecipePhoto recipe={r} emojiSize={44} style={{ height: 112 }} />
              <View style={{ padding: spacing.md, gap: 4 }}>
                <Text style={[type.bodyStrong, { color: colors.textMain }]} numberOfLines={1}>
                  {r.name}
                </Text>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <Text style={{ fontFamily: type.button.fontFamily, fontSize: 11, color: colors.orange }}>{r.time}</Text>
                  <Text style={{ fontFamily: type.button.fontFamily, fontSize: 11, color: colors.rose }}>{r.calories} kcal</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}
