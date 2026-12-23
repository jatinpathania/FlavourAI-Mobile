import { Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import type { Recipe } from '@/lib/recipes';
import { useTheme } from '@/theme';

type IconProps = Parameters<typeof Icon>[0];
type Stat = { key: string; ios: IconProps['ios']; android: IconProps['android']; text: string; color: string; label: string };

type StatChipsProps = {
  recipe: Pick<Recipe, 'time' | 'calories' | 'protein'>;
  size?: 'small' | 'regular';
};

/** Time · kcal · protein chips, tinted like the web (orange, rose, emerald). Calories and protein are per serving. */
export function StatChips({ recipe, size = 'regular' }: StatChipsProps) {
  const { colors, radius, spacing, fonts } = useTheme();
  const small = size === 'small';

  const stats: Stat[] = [
    recipe.time ? { key: 'time', ios: 'clock', android: 'schedule', text: recipe.time, color: colors.orange, label: `Takes ${recipe.time}` } : null,
    recipe.calories
      ? { key: 'kcal', ios: 'flame', android: 'local_fire_department', text: `${recipe.calories} kcal`, color: colors.rose, label: `${recipe.calories} calories per serving` }
      : null,
    recipe.protein
      ? { key: 'protein', ios: 'bolt', android: 'bolt', text: `${recipe.protein} protein`, color: colors.brandText, label: `${recipe.protein} protein per serving` }
      : null,
  ].filter((s): s is Stat => s !== null);

  if (!stats.length) return null;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: small ? spacing.xs : spacing.sm }}>
      {stats.map((s) => (
        <View
          key={s.key}
          accessible
          accessibilityLabel={s.label}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: small ? 6 : spacing.sm,
            paddingVertical: small ? 2 : 4,
            borderRadius: radius.sm,
            backgroundColor: `${s.color}1f`,
          }}>
          <Icon ios={s.ios} android={s.android} size={small ? 12 : 14} color={s.color} />
          <Text style={{ fontFamily: fonts.bold, fontSize: small ? 11 : 12, color: s.color }}>{s.text}</Text>
        </View>
      ))}
    </View>
  );
}
