import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState } from '@/components/ui/TabScreen';
import { toast } from '@/components/ui/Toast';
import { useRefreshControl } from '@/components/ui/useRefreshControl';
import { RecipeGridCard } from '@/features/recipes/RecipeGridCard';
import { haptics } from '@/lib/haptics';
import { refreshRecipePhotos } from '@/lib/recipe-photos';
import {
  deleteRecipe,
  normalizeRecipe,
  saveRecipe,
  toggleFavourite,
  useFavourites,
  useRecipes,
  type Recipe,
} from '@/lib/recipes';
import { useTheme } from '@/theme';

type Shelf = 'library' | 'favourites';
type Category = 'all' | 'breakfast' | 'lunch' | 'snack' | 'dinner';

const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'breakfast', label: '🌅 Breakfast' },
  { value: 'lunch', label: '☀️ Lunch' },
  { value: 'snack', label: '🍿 Snack' },
  { value: 'dinner', label: '🌙 Dinner' },
];

const GAP = 12;

/** My recipes | Favourites (web: app/kitchen/recipes + app/kitchen/favourites). */
export default function RecipesScreen() {
  const { spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const recipes = useRecipes();
  const favourites = useFavourites();
  // Recipes live on this phone; what can be missing is a photo that failed to load.
  const refreshControl = useRefreshControl(refreshRecipePhotos);

  const [view, setView] = useState<Shelf>('library');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');

  const source = view === 'library' ? recipes : favourites;
  const q = query.trim().toLowerCase();
  const list = source
    .map(normalizeRecipe)
    .filter(
      (r) =>
        (category === 'all' || r.category === category) &&
        (!q || r.name.toLowerCase().includes(q) || r.ingredients.some((i) => i.toLowerCase().includes(q))),
    );

  const cardWidth = (width - spacing.lg * 2 - GAP) / 2;

  const moreOptions = (recipe: Recipe) => {
    haptics.longPress();
    if (view === 'favourites') {
      Alert.alert(recipe.name, undefined, [
        {
          text: 'Remove from favourites',
          style: 'destructive',
          onPress: () => {
            toggleFavourite(recipe);
            toast(`Removed ${recipe.name} from favourites`, { tone: 'info', action: { label: 'Undo', onPress: () => toggleFavourite(recipe) } });
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    Alert.alert(recipe.name, undefined, [
      {
        text: 'Delete recipe',
        style: 'destructive',
        onPress: () => {
          const original = recipes.find((r) => r.id === recipe.id);
          deleteRecipe(recipe.id);
          toast(`Deleted ${recipe.name}`, {
            tone: 'info',
            action: original ? { label: 'Undo', onPress: () => saveRecipe(original) } : undefined,
          });
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <FlatList
      key={view}
      refreshControl={refreshControl}
      data={list}
      keyExtractor={(r) => r.key}
      numColumns={2}
      columnWrapperStyle={{ gap: GAP }}
      renderItem={({ item }) => <RecipeGridCard recipe={item} width={cardWidth} onLongPress={() => moreOptions(item)} />}
      ListHeaderComponent={
        <Header
          view={view}
          onView={setView}
          count={source.length}
          query={query}
          onQuery={setQuery}
          category={category}
          onCategory={setCategory}
        />
      }
      ListEmptyComponent={
        <Empty
          view={view}
          query={query.trim()}
          category={category}
          hasAny={source.length > 0}
          onClear={() => {
            setQuery('');
            setCategory('all');
          }}
        />
      }
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      // iOS insets for the status bar and tab bar itself; Android needs the top inset by hand.
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        flexGrow: 1,
        gap: GAP,
        paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + spacing.lg,
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.xxl,
      }}
      style={{ flex: 1 }}
    />
  );
}

type HeaderProps = {
  view: Shelf;
  onView: (v: Shelf) => void;
  count: number;
  query: string;
  onQuery: (q: string) => void;
  category: Category;
  onCategory: (c: Category) => void;
};

// A stable component (not an inline function) so the search field keeps focus while typing.
function Header({ view, onView, count, query, onQuery, category, onCategory }: HeaderProps) {
  const { colors, radius, spacing, type } = useTheme();

  return (
    <View style={{ gap: spacing.lg, marginBottom: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[type.title, { color: colors.textMain }]}>
            Recipes
          </Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {count} {view === 'library' ? 'saved' : count === 1 ? 'favourite' : 'favourites'}
          </Text>
        </View>
        <Button
          onPress={() => router.push('/create-recipe')}
          icon={<Icon ios="sparkles" android="auto_awesome" size={16} color={colors.onBrand} />}
          style={{ minHeight: 42 }}>
          Create with AI
        </Button>
      </View>

      <Segmented
        options={[
          { value: 'library', label: 'My recipes' },
          { value: 'favourites', label: 'Favourites' },
        ]}
        value={view}
        onChange={onView}
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.bgCard,
        }}>
        <Icon ios="magnifyingglass" android="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={onQuery}
          placeholder="Search a dish or ingredient"
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.brand}
          cursorColor={colors.brand}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Search recipes"
          style={[type.body, { flex: 1, color: colors.textMain, paddingVertical: spacing.md }]}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {CATEGORIES.map((c) => {
          const selected = c.value === category;
          return (
            <Pressable
              key={c.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={c.value === 'all' ? 'All meals' : c.value}
              onPress={() => {
                haptics.select();
                onCategory(c.value);
              }}
              hitSlop={{ top: 6, bottom: 6 }}
              style={({ pressed }) => ({
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: selected ? colors.brand : colors.border,
                backgroundColor: selected ? colors.brand : pressed ? colors.bgHover : colors.bgCard,
              })}>
              <Text style={[type.caption, { color: selected ? colors.onBrand : colors.textMain, fontFamily: type.button.fontFamily }]}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

type EmptyProps = { view: Shelf; query: string; category: Category; hasAny: boolean; onClear: () => void };

function Empty({ view, query, category, hasAny, onClear }: EmptyProps) {
  if (view === 'favourites' && !hasAny) {
    return <EmptyState emoji="💚" title="No favourites yet" message="Tap the heart on any recipe, or Save one in the chat, and it lands here." />;
  }
  if (!hasAny) {
    return (
      <EmptyState emoji="🍽️" title="No recipes here yet" message="Ask the chat for a recipe and save it, or create one from what's in your fridge.">
        <Button onPress={() => router.push('/create-recipe')} style={{ marginTop: 12, minHeight: 44 }}>
          Create one
        </Button>
      </EmptyState>
    );
  }
  return (
    <EmptyState
      emoji="🔍"
      title={query ? `Nothing matches “${query}”` : `No ${category} recipes yet`}
      message="Try another word, or clear the filters.">
      <Button variant="secondary" onPress={onClear} style={{ marginTop: 12, minHeight: 44 }}>
        Clear filters
      </Button>
    </EmptyState>
  );
}
