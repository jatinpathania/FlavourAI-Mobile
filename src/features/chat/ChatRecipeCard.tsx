import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/components/ui/Toast';
import { PlanRecipeSheet } from '@/features/plan/PlanRecipeSheet';
import { StatChips } from '@/features/recipes/StatChips';
import { addShoppingItems, saveRecipe, startCooking, toggleFavourite, useIsFavourite, type Recipe } from '@/lib/recipes';
import { useTheme } from '@/theme';

/** A recipe reply as a card: stats, ingredients, collapsible steps, and Cook / Save / Shop (web: ChatMessage's RecipeCard). */
export function ChatRecipeCard({ recipe }: { recipe: Recipe }) {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const saved = useIsFavourite(recipe);
  const [open, setOpen] = useState(false);
  const [planning, setPlanning] = useState(false);

  const save = () => {
    // This version replaces a saved one with the same name: it's the one they're looking at.
    if (!saved) saveRecipe(recipe, { overwrite: true });
    const added = toggleFavourite(recipe);
    toast(added ? `Saved ${recipe.name}` : `Removed ${recipe.name} from favourites`, {
      tone: added ? 'success' : 'info',
      action: added ? { label: 'View', onPress: () => router.push({ pathname: '/recipe/[key]', params: { key: recipe.key } }) } : undefined,
    });
  };

  const cook = () => {
    startCooking(recipe);
    router.push('/cook');
  };

  const shop = () => {
    const n = addShoppingItems(recipe.ingredients, recipe.name);
    toast(n ? `${n} item${n === 1 ? '' : 's'} added to your shopping list` : 'Already on your shopping list', {
      tone: n ? 'success' : 'info',
      action: { label: 'View', onPress: () => router.push('/shopping') },
    });
  };

  return (
    <View
      style={{
        borderRadius: radius.xl,
        borderTopLeftRadius: 4,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.bgCard,
        backgroundImage: `linear-gradient(180deg, ${colors.brandLight} 0%, transparent 35%)`,
        boxShadow: shadows.card,
        padding: spacing.lg,
        gap: spacing.md,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: radius.lg,
            backgroundColor: colors.bgHover,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ fontSize: 26 }} accessibilityElementsHidden importantForAccessibility="no">
            {recipe.emoji}
          </Text>
        </View>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
            {recipe.name}
          </Text>
          <StatChips recipe={recipe} size="small" />
          {/* "Serves 2. …": the servings the stats are per, and any diet adaptation. */}
          {recipe.description ? <Text style={[type.caption, { color: colors.textMuted }]}>{recipe.description}</Text> : null}
        </View>
        <IconButton
          ios={saved ? 'bookmark.fill' : 'bookmark'}
          android={saved ? 'bookmark_added' : 'bookmark_border'}
          label={saved ? 'Remove from favourites' : 'Save to favourites'}
          active={saved}
          onPress={save}
          style={{ marginTop: -spacing.sm, marginRight: -spacing.sm }}
        />
      </View>

      <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityLabel={`Ingredients: ${recipe.ingredients.join(', ')}`}>
        {recipe.ingredients.map((ing, i) => (
          <View
            key={`${i}-${ing}`}
            style={{
              paddingHorizontal: spacing.md,
              paddingVertical: 5,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.bgBase,
            }}>
            <Text style={[type.caption, { color: colors.textMain }]}>{ing}</Text>
          </View>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${recipe.steps.length} steps. ${open ? 'Hide' : 'Show'} method`}
        onPress={() => setOpen((v) => !v)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: radius.md,
          backgroundColor: pressed ? colors.bgHover : `${colors.bgHover}99`,
        })}>
        <Text style={[type.label, { color: colors.textMuted }]}>{recipe.steps.length} steps</Text>
        <Icon ios={open ? 'chevron.up' : 'chevron.down'} android={open ? 'expand_less' : 'expand_more'} size={18} color={colors.textMuted} />
      </Pressable>

      {open ? (
        <View style={{ gap: spacing.md }}>
          {recipe.steps.map((step, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: spacing.md }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: colors.brand,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 1,
                }}>
                <Text style={{ fontFamily: type.button.fontFamily, fontSize: 11, color: colors.onBrand }}>{i + 1}</Text>
              </View>
              <Text style={[type.body, { flex: 1, color: colors.textMain }]} selectable>
                {step}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button
          onPress={cook}
          icon={<Icon ios="play.fill" android="play_arrow" size={16} color={colors.onBrand} />}
          style={{ flex: 1, minHeight: 46 }}>
          Cook it
        </Button>
        <IconButton ios="cart.badge.plus" android="add_shopping_cart" label="Add ingredients to shopping list" variant="outline" onPress={shop} />
        <IconButton ios="calendar.badge.plus" android="calendar_add_on" label="Add to meal plan" variant="outline" onPress={() => setPlanning(true)} />
      </View>
      {planning ? <PlanRecipeSheet recipe={recipe} onClose={() => setPlanning(false)} /> : null}
    </View>
  );
}
