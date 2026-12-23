import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { usePhotoPending } from '@/lib/recipe-photos';
import type { Recipe } from '@/lib/recipes';
import { useTheme } from '@/theme';

type RecipePhotoProps = {
  recipe: Pick<Recipe, 'key' | 'image' | 'emoji'>;
  /** Emoji size when there's no photo. */
  emojiSize?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The dish photo, or its emoji on a soft gradient when there isn't one.
 * While the photo is being looked up, a gentle pulse reads as "loading"
 * (the emoji would read as final).
 */
export function RecipePhoto({ recipe, emojiSize = 48, style }: RecipePhotoProps) {
  const { colors } = useTheme();
  const pending = usePhotoPending().has(recipe.key);

  return (
    <View
      style={[
        {
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.bgHover,
          backgroundImage: `linear-gradient(135deg, ${colors.brandGlow}, ${colors.bgHover})`,
        },
        style,
      ]}>
      {recipe.image ? (
        <Image
          source={{ uri: recipe.image }}
          recyclingKey={recipe.key}
          contentFit="cover"
          transition={250}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
          accessibilityIgnoresInvertColors
        />
      ) : pending ? (
        <Pulse />
      ) : (
        <Text style={{ fontSize: emojiSize }} accessibilityElementsHidden importantForAccessibility="no">
          {recipe.emoji || '🍽️'}
        </Text>
      )}
    </View>
  );
}

function Pulse() {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.35);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.8, { duration: 700 }), -1, true);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      accessibilityLabel="Loading photo"
      style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.bgHover }, animated]}
    />
  );
}
