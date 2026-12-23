import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Segmented } from '@/components/ui/Segmented';
import { Stepper } from '@/components/ui/Stepper';
import { EmptyState } from '@/components/ui/TabScreen';
import { toast } from '@/components/ui/Toast';
import { PlanRecipeSheet } from '@/features/plan/PlanRecipeSheet';
import { RecipePhoto } from '@/features/recipes/RecipePhoto';
import { StatChips } from '@/features/recipes/StatChips';
import { hasQuantities, parseDurations, scaleIngredient, type UnitSystem } from '@/lib/recipe-parse';
import {
  addShoppingItems,
  BASE_SERVINGS,
  deleteRecipe,
  findRecipe,
  sameRecipe,
  saveRecipe,
  startCooking,
  toggleFavourite,
  useFavourites,
  useRecipes,
} from '@/lib/recipes';
import { useActiveCook } from '@/lib/cooking';
import { useSettings } from '@/lib/settings';
import { addTimer } from '@/lib/timers';
import { useTheme } from '@/theme';

const MAX_SERVINGS = 12;

/** Recipe detail: photo, nutrition, servings scaling, metric/imperial, ingredients, method. */
export default function RecipeScreen() {
  const { key = '' } = useLocalSearchParams<{ key: string }>();
  const { colors, radius, spacing, type, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const recipes = useRecipes();
  const favourites = useFavourites();

  const recipe = findRecipe(key, recipes, favourites);
  const saved = recipes.find((r) => (r.key || '') === key) ?? null;
  const fav = favourites.some((f) => f.key === key);
  const cooking = useActiveCook()?.recipe;
  const underway = !!recipe && !!cooking && sameRecipe(cooking, recipe);

  const [servingsChoice, setServings] = useState<number | null>(null);
  const [planning, setPlanning] = useState(false);
  const [unitsChoice, setUnits] = useState<UnitSystem | null>(null);

  if (!recipe) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgBase, paddingTop: insets.top, paddingHorizontal: spacing.lg }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => router.back()} />
        <EmptyState emoji="🍽️" title="Recipe not found" message="It may have been deleted." />
      </View>
    );
  }

  const base = recipe.servings ?? BASE_SERVINGS;
  const servings = servingsChoice ?? base;
  const units = unitsChoice ?? settings.units;
  const scalable = hasQuantities(recipe.ingredients);
  const ingredients = recipe.ingredients.map((line) => scaleIngredient(line, servings / base, units));

  const nutrition = [
    { label: 'Calories', value: recipe.calories ? `${recipe.calories}` : '', unit: 'kcal' },
    { label: 'Protein', value: recipe.protein ? recipe.protein.replace(/\s*g$/i, '') : '', unit: 'g' },
    { label: 'Carbs', value: recipe.carbs != null ? `${recipe.carbs}` : '', unit: 'g' },
    { label: 'Fat', value: recipe.fat != null ? `${recipe.fat}` : '', unit: 'g' },
  ].filter((n) => n.value);

  const toggleFav = () => {
    const added = toggleFavourite(recipe);
    toast(added ? 'Saved to favourites' : 'Removed from favourites', { tone: added ? 'success' : 'info' });
  };

  const shop = () => {
    const n = addShoppingItems(ingredients, recipe.name);
    toast(n ? `${n} item${n === 1 ? '' : 's'} added to your shopping list` : 'Already on your shopping list', {
      tone: n ? 'success' : 'info',
      action: { label: 'View', onPress: () => router.push('/shopping') },
    });
  };

  const cook = () => {
    startCooking(recipe);
    router.push('/cook');
  };

  const remove = () => {
    if (!saved) return;
    Alert.alert(`Delete ${recipe.name}?`, 'It will be removed from your recipes on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteRecipe(saved.id);
          router.back();
          toast(`Deleted ${recipe.name}`, { tone: 'info', action: { label: 'Undo', onPress: () => saveRecipe(saved) } });
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <View>
          <RecipePhoto recipe={recipe} emojiSize={88} style={{ height: 300 + insets.top }} />
          {/* Fades the photo into the page. */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 120,
              backgroundImage: `linear-gradient(180deg, transparent, ${colors.bgBase})`,
            }}
          />
        </View>

        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.xl, marginTop: -spacing.xl }}>
          <View style={{ gap: spacing.sm }}>
            <Text accessibilityRole="header" style={[type.display, { color: colors.textMain }]}>
              {recipe.name}
            </Text>
            {recipe.description ? <Text style={[type.body, { color: colors.textMuted }]}>{recipe.description}</Text> : null}
            <StatChips recipe={recipe} />
          </View>

          {nutrition.length > 1 ? (
            <View style={{ gap: spacing.sm }}>
              <Text style={[type.label, { color: colors.textMuted }]}>Nutrition per serving</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                {nutrition.map((n) => (
                  <View
                    key={n.label}
                    accessible
                    accessibilityLabel={`${n.label}: ${n.value} ${n.unit === 'g' ? 'grams' : 'calories'}`}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      paddingVertical: spacing.md,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.bgCard,
                    }}>
                    <Text style={[type.heading, { color: colors.textMain }]}>
                      {n.value}
                      <Text style={[type.caption, { color: colors.textMuted }]}> {n.unit}</Text>
                    </Text>
                    <Text style={[type.caption, { color: colors.textMuted }]}>{n.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ gap: spacing.md }}>
            <Text style={[type.label, { color: colors.textMuted }]}>You’ll need</Text>

            {scalable ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, flexWrap: 'wrap' }}>
                <Stepper
                  value={servings}
                  onChange={setServings}
                  min={1}
                  max={MAX_SERVINGS}
                  label={`${servings} serving${servings === 1 ? '' : 's'}`}
                />
                <Segmented
                  size="compact"
                  options={[
                    { value: 'metric', label: 'Metric' },
                    { value: 'imperial', label: 'Imperial' },
                  ]}
                  value={units}
                  onChange={setUnits}
                />
              </View>
            ) : null}

            <View
              style={{
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.bgCard,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
              }}>
              {ingredients.map((line, i) => (
                <View
                  key={`${i}-${line}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingVertical: spacing.sm,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: colors.border,
                  }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand }} />
                  <Text style={[type.body, { flex: 1, color: colors.textMain }]} selectable>
                    {line}
                  </Text>
                </View>
              ))}
            </View>

            <Button
              variant="secondary"
              onPress={shop}
              icon={<Icon ios="cart.badge.plus" android="add_shopping_cart" size={18} color={colors.textMain} />}>
              Add to shopping list
            </Button>
          </View>

          <View style={{ gap: spacing.md }}>
            <Text style={[type.label, { color: colors.textMuted }]}>Method</Text>
            {recipe.steps.map((step, i) => {
              const durations = parseDurations(step);
              return (
                <View key={i} style={{ flexDirection: 'row', gap: spacing.md }}>
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      backgroundColor: colors.brand,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ fontFamily: type.button.fontFamily, fontSize: 12, color: colors.onBrand }}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Text style={[type.body, { color: colors.textMain }]} selectable>
                      {step}
                    </Text>
                    {durations.length ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                        {durations.map((d) => (
                          <Pressable
                            key={d.label}
                            accessibilityRole="button"
                            accessibilityLabel={`Start a ${d.label} timer for step ${i + 1}`}
                            onPress={() => {
                              addTimer({ label: `${recipe.name} · step ${i + 1}`, emoji: recipe.emoji, minutes: d.minutes, source: 'recipe' });
                              toast(`Timer started: ${d.label}`, { tone: 'info', action: { label: 'Timers', onPress: () => router.push('/timers') } });
                            }}
                            hitSlop={8}
                            style={({ pressed }) => ({
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 4,
                              paddingHorizontal: spacing.sm,
                              paddingVertical: 6,
                              borderRadius: radius.sm,
                              backgroundColor: pressed ? colors.brandGlow : colors.brandLight,
                            })}>
                            <Icon ios="timer" android="timer" size={13} color={colors.brandText} />
                            <Text style={{ fontFamily: type.button.fontFamily, fontSize: 11, color: colors.brandText }}>{d.label}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Floating over the photo. */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: insets.top + spacing.sm,
          left: spacing.lg,
          right: spacing.lg,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" variant="overlay" onPress={() => router.back()} />
        <IconButton
          ios={fav ? 'heart.fill' : 'heart'}
          android={fav ? 'favorite' : 'favorite_border'}
          label={fav ? 'Remove from favourites' : 'Save to favourites'}
          variant="overlay"
          active={fav}
          activeColor={colors.rose}
          onPress={toggleFav}
        />
      </View>

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + spacing.md,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.bgPanel,
          boxShadow: shadows.card,
        }}>
        <Button
          onPress={cook}
          icon={<Icon ios="play.fill" android="play_arrow" size={18} color={colors.onBrand} />}
          style={{ flex: 1 }}>
          {underway ? 'Continue cooking' : 'Cook now'}
        </Button>
        <IconButton ios="calendar.badge.plus" android="calendar_add_on" label="Add to meal plan" variant="outline" size={22} onPress={() => setPlanning(true)} />
        {saved ? <IconButton ios="trash" android="delete" label={`Delete ${recipe.name}`} variant="outline" size={22} onPress={remove} /> : null}
      </View>
      {planning ? <PlanRecipeSheet recipe={recipe} onClose={() => setPlanning(false)} /> : null}
    </View>
  );
}
