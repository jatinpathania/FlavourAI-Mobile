import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/components/ui/Toast';
import { toggleFavourite, useIsFavourite, type Recipe } from '@/lib/recipes';
import { useTheme } from '@/theme';

import { RecipePhoto } from './RecipePhoto';

type RecipeGridCardProps = {
  recipe: Recipe;
  width: number;
  /** Long-press: delete (library) or unfavourite (favourites). */
  onLongPress: () => void;
};

/** Photo card for the recipe grid: tap to open, heart to favourite, long-press for more. */
export function RecipeGridCard({ recipe, width, onLongPress }: RecipeGridCardProps) {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const fav = useIsFavourite(recipe);

  const toggle = () => {
    const added = toggleFavourite(recipe);
    toast(added ? 'Saved to favourites' : 'Removed from favourites', { tone: added ? 'success' : 'info' });
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[recipe.name, recipe.time, recipe.calories ? `${recipe.calories} calories` : ''].filter(Boolean).join(', ')}
      accessibilityHint="Opens the recipe. Long-press for more options."
      onPress={() => router.push({ pathname: '/recipe/[key]', params: { key: recipe.key } })}
      onLongPress={onLongPress}
      // VoiceOver reads the card as one button, so the heart and the long-press menu are actions on it.
      accessibilityActions={[
        { name: 'favourite', label: fav ? 'Remove from favourites' : 'Save to favourites' },
        { name: 'more', label: 'More options' },
      ]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'favourite' ? toggle() : onLongPress())}
      style={({ pressed }) => ({
        width,
        borderRadius: radius.lg,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: pressed ? colors.brand : colors.border,
        backgroundColor: colors.bgCard,
        boxShadow: shadows.card,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      <View>
        <RecipePhoto recipe={recipe} emojiSize={52} style={{ height: width * 0.75 }} />
        <IconButton
          ios={fav ? 'heart.fill' : 'heart'}
          android={fav ? 'favorite' : 'favorite_border'}
          label={fav ? `Unfavourite ${recipe.name}` : `Favourite ${recipe.name}`}
          variant="overlay"
          active={fav}
          activeColor={colors.rose}
          size={16}
          onPress={toggle}
          style={{ position: 'absolute', top: spacing.sm, right: spacing.sm }}
        />
      </View>
      <View style={{ padding: spacing.md, gap: 6 }}>
        <Text style={[type.bodyStrong, { color: colors.textMain }]} numberOfLines={1}>
          {recipe.name}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {recipe.time ? <Text style={{ fontFamily: type.button.fontFamily, fontSize: 11, color: colors.orange }}>{recipe.time}</Text> : null}
          {recipe.calories ? (
            <Text style={{ fontFamily: type.button.fontFamily, fontSize: 11, color: colors.rose }}>{recipe.calories} kcal</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
