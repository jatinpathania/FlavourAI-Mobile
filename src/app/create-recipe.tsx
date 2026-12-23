import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Notice } from '@/components/ui/Notice';
import { toast } from '@/components/ui/Toast';
import { StatChips } from '@/features/recipes/StatChips';
import { errorMessage } from '@/lib/api';
import { chatApi } from '@/lib/chat-api';
import { guestQuota, useGuestQuota } from '@/lib/guest-quota';
import { usePantry } from '@/lib/pantry';
import { normalizeRecipe, saveRecipe, type Recipe } from '@/lib/recipes';
import { useTheme } from '@/theme';

/** Starting points for an empty box. Plant-based and nut-free, so they suit every diet setting. */
const IDEAS = [
  { emoji: '🍚', text: 'Leftover rice, onion, tomatoes' },
  { emoji: '🫘', text: 'Chickpeas, spinach, garlic' },
  { emoji: '🥔', text: 'Potatoes, peas, ginger' },
  { emoji: '🍌', text: 'Oats, banana, cinnamon' },
];

/** Ingredients in, one full recipe out (`/chat/generate-recipe`); save it to the library. Web: "Create with AI". */
export default function CreateRecipeScreen() {
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const quota = useGuestQuota();

  const [ingredients, setIngredients] = useState('');
  const [generating, setGenerating] = useState(false);
  const [draft, setDraft] = useState<Recipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  // What they told the week planner they have comes first.
  const mine = usePantry().vegetableNames.slice(0, 6).join(', ');
  const ideas = mine ? [{ emoji: '🥕', text: mine }, ...IDEAS] : IDEAS;

  const generate = async () => {
    const text = ingredients.trim();
    if (!text || generating) return;
    if (!guestQuota.guard()) return;

    setGenerating(true);
    setDraft(null);
    setError(null);
    try {
      const res = await chatApi.generateRecipe(text);
      guestQuota.record(res.quota);
      const r = res.recipe;
      if (!r) {
        setError('Could not write that recipe. Try listing a few more ingredients.');
        return;
      }
      setDraft(
        normalizeRecipe({
          ...r,
          name: r.recipeName || r.name,
          category: r.tags?.find((t) => /breakfast|lunch|dinner|snack/i.test(t)) || 'dinner',
        }),
      );
    } catch (err) {
      guestQuota.recordFailure(err);
      setError(errorMessage(err, 'Could not write that recipe. Try listing a few more ingredients.'));
    } finally {
      setGenerating(false);
    }
  };

  const keep = () => {
    if (!draft) return;
    const { recipe, added } = saveRecipe(draft, { overwrite: true });
    toast(added ? `${recipe.name} saved` : `${recipe.name} updated`);
    router.replace({ pathname: '/recipe/[key]', params: { key: recipe.key } });
  };

  const startOver = () => {
    setDraft(null);
    inputRef.current?.focus();
  };

  return (
    // iOS shows this as a page sheet (not at the top of the screen), where KeyboardAvoidingView mis-measures;
    // the scroll view's own keyboard insets handle it there. Android modals are full screen.
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: Platform.OS === 'android' ? insets.top + spacing.sm : spacing.lg,
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.sm,
        }}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.textMain }]}>
          Create with AI
        </Text>
        <IconButton ios="xmark" android="close" label="Close" onPress={() => router.back()} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
        <Text style={[type.body, { color: colors.textMuted }]}>
          List what you have — or name a dish — and get a full recipe with quantities, steps and nutrition.
        </Text>

        <TextInput
          ref={inputRef}
          value={ingredients}
          onChangeText={setIngredients}
          placeholder="e.g. chicken, garlic, tomatoes, pasta"
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.brand}
          cursorColor={colors.brand}
          multiline
          autoFocus
          maxLength={500}
          textAlignVertical="top"
          accessibilityLabel="Ingredients you have"
          style={[
            type.body,
            {
              minHeight: 110,
              color: colors.textMain,
              padding: spacing.lg,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.borderLight,
              backgroundColor: colors.bgCard,
            },
          ]}
        />

        <View style={{ gap: spacing.sm }}>
          <Button
            onPress={generate}
            loading={generating}
            loadingLabel="Writing your recipe…"
            disabled={!ingredients.trim()}
            icon={<Icon ios="frying.pan" android="skillet" size={18} color={colors.onBrand} />}>
            Write me a recipe
          </Button>
          {quota.limited ? (
            <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
              {quota.remaining > 0
                ? `${quota.remaining} free prompt${quota.remaining === 1 ? '' : 's'} left`
                : 'Sign in for unlimited recipes'}
            </Text>
          ) : null}
        </View>

        {error ? <Notice tone="error">{error}</Notice> : null}

        {!draft && !generating && !ingredients.trim() ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={[type.label, { color: colors.textMuted }]}>Or start from</Text>
            {ideas.map((idea) => (
              <Pressable
                key={idea.text}
                accessibilityRole="button"
                accessibilityLabel={`Use ${idea.text}`}
                onPress={() => setIngredients(idea.text)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  minHeight: 48,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.sm,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: pressed ? colors.brand : colors.border,
                  backgroundColor: pressed ? colors.bgHover : colors.bgCard,
                })}>
                <Text style={{ fontSize: 20 }}>{idea.emoji}</Text>
                <Text style={[type.body, { flex: 1, color: colors.textMain }]} numberOfLines={1}>
                  {idea.text}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {draft ? <DraftPreview recipe={draft} onSave={keep} onDiscard={startOver} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DraftPreview({ recipe, onSave, onDiscard }: { recipe: Recipe; onSave: () => void; onDiscard: () => void }) {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const meta = [recipe.difficulty, recipe.servings ? `serves ${recipe.servings}` : '', `${recipe.steps.length} steps`].filter(Boolean).join(' · ');

  return (
    <View
      style={{
        gap: spacing.lg,
        padding: spacing.lg,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.bgCard,
        backgroundImage: `linear-gradient(180deg, ${colors.brandLight} 0%, transparent 30%)`,
        boxShadow: shadows.card,
      }}>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <Text style={{ fontSize: 40 }}>{recipe.emoji}</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
            {recipe.name}
          </Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{meta}</Text>
        </View>
      </View>
      <StatChips recipe={recipe} />
      {recipe.description ? <Text style={[type.body, { color: colors.textMuted }]}>{recipe.description}</Text> : null}

      <View style={{ gap: spacing.sm }}>
        <Text style={[type.label, { color: colors.textMuted }]}>Ingredients</Text>
        {recipe.ingredients.map((line, i) => (
          <View key={`${i}-${line}`} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand }} />
            <Text style={[type.body, { flex: 1, color: colors.textMain }]}>{line}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: spacing.sm }}>
        <Text style={[type.label, { color: colors.textMuted }]}>Method</Text>
        {recipe.steps.map((step, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Text style={[type.bodyStrong, { color: colors.brandText, minWidth: 18 }]}>{i + 1}.</Text>
            <Text style={[type.body, { flex: 1, color: colors.textMain }]}>{step}</Text>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button variant="secondary" onPress={onDiscard} style={{ flex: 1 }}>
          Start over
        </Button>
        <Button onPress={onSave} style={{ flex: 1 }}>
          Save recipe
        </Button>
      </View>
    </View>
  );
}
