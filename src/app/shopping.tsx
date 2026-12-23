import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState } from '@/components/ui/TabScreen';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/Toast';
import { dateKey, weekOf } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { ingredientsForDays, useMealPlan } from '@/lib/meal-plan';
import { addShoppingItems, useRecipes, type ShoppingItem } from '@/lib/recipes';
import { groupByAisle, removeShoppingItems, shoppingText, toggleShoppingItem, useShopping } from '@/lib/shopping';
import { useTheme } from '@/theme';

/** Shopping list by aisle (web: app/kitchen/shopping). */
export default function ShoppingScreen() {
  const { colors, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const items = useShopping();
  const plan = useMealPlan();
  const recipes = useRecipes();
  const [draft, setDraft] = useState('');

  const done = items.filter((i) => i.checked).length;
  const left = items.length - done;

  const add = () => {
    const names = draft.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    if (!addShoppingItems(names, 'Added manually')) toast('Already on your list', { tone: 'info' });
    setDraft('');
  };

  const fillFromPlan = () => {
    const { ingredients, meals } = ingredientsForDays(plan, weekOf(dateKey()), recipes);
    if (!meals) return toast('Nothing planned this week yet', { tone: 'info' });
    if (!ingredients.length) return toast('Your planned meals have no saved ingredients', { tone: 'info' });
    const added = addShoppingItems(ingredients, 'From meal plan');
    toast(added ? `Added ${added} ingredient${added === 1 ? '' : 's'} from your plan` : 'Everything from your plan is already listed', {
      tone: added ? 'success' : 'info',
    });
  };

  const removeWithUndo = (drop: (item: ShoppingItem) => boolean, message: string) =>
    toast(message, { tone: 'info', action: { label: 'Undo', onPress: removeShoppingItems(drop) } });

  const emptyList = () =>
    Alert.alert('Empty the list?', `This removes all ${items.length} items.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Empty', style: 'destructive', onPress: () => removeWithUndo(() => true, 'Shopping list emptied') },
    ]);

  const share = () => {
    Share.share({ message: shoppingText(items) }).catch(() => toast('Could not share the list', { tone: 'error' }));
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScreenHeader title="Shopping list" subtitle={items.length ? `${left} of ${items.length} still to get` : 'Nothing to buy yet'}>
        {left ? <IconButton ios="square.and.arrow.up" android="share" label="Share list" onPress={share} /> : null}
      </ScreenHeader>

      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.md, gap: spacing.md }}>
        {items.length ? (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`${done} of ${items.length} picked up`}
            style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.border }}>
            <View style={{ width: `${(done / items.length) * 100}%`, height: '100%', backgroundColor: colors.brand }} />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <TextField
              value={draft}
              onChangeText={setDraft}
              placeholder="Add items, comma separated"
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={add}
              accessibilityLabel="Add an item"
            />
          </View>
          <Button onPress={add} disabled={!draft.trim()}>
            Add
          </Button>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.xl }}>
        {items.length === 0 ? (
          <EmptyState emoji="🛒" title="Your list is empty" message="Add items above, pull in this week’s meal plan, or send ingredients from any recipe.">
            <Button onPress={fillFromPlan} style={{ marginTop: spacing.md }}>
              Fill from meal plan
            </Button>
          </EmptyState>
        ) : (
          <>
            {groupByAisle(items).map((group) => (
              <View key={group.id} style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text accessibilityElementsHidden importantForAccessibility="no">{group.emoji}</Text>
                  <Text accessibilityRole="header" style={[type.label, { flex: 1, color: colors.textMuted }]}>
                    {group.label}
                  </Text>
                  <Text style={[type.caption, { color: colors.textMuted }]}>{group.items.filter((i) => !i.checked).length} left</Text>
                </View>
                {group.items.map((item) => (
                  <ItemRow key={item.id} item={item} onRemove={() => removeWithUndo((i) => i.id === item.id, `Removed ${item.name}`)} />
                ))}
              </View>
            ))}
            <View style={{ gap: spacing.sm }}>
              <Button variant="secondary" onPress={fillFromPlan} icon={<Icon ios="calendar" android="calendar_month" size={18} color={colors.textMain} />}>
                Add this week’s meal plan
              </Button>
              {done ? (
                <Button variant="secondary" onPress={() => removeWithUndo((i) => i.checked, `Cleared ${done} picked up`)}>
                  {`Clear ${done} picked up`}
                </Button>
              ) : null}
              <Button variant="ghost" onPress={emptyList}>
                Empty list
              </Button>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ItemRow({ item, onRemove }: { item: ShoppingItem; onRemove: () => void }) {
  const { colors, radius, spacing, type } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.bgCard,
        opacity: item.checked ? 0.6 : 1,
      }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        accessibilityLabel={item.name}
        onPress={() => {
          haptics.select();
          toggleShoppingItem(item.id);
        }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md }}>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: item.checked ? 0 : 2,
            borderColor: colors.textMuted,
            backgroundColor: item.checked ? colors.brand : 'transparent',
          }}>
          {item.checked ? <Icon ios="checkmark" android="check" size={14} color={colors.onBrand} /> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[type.bodyStrong, { color: item.checked ? colors.textMuted : colors.textMain, textDecorationLine: item.checked ? 'line-through' : 'none' }]}>
            {item.name}
          </Text>
          {item.source ? (
            <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
              {item.source}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <IconButton ios="xmark" android="close" size={18} label={`Remove ${item.name}`} onPress={onRemove} />
    </View>
  );
}
