import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Switch, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Segmented } from '@/components/ui/Segmented';
import { TextField } from '@/components/ui/TextField';
import { planWeekWithAI } from '@/features/plan/ai-plan';
import { openPlanDay } from '@/features/plan/plan-day';
import { addDays, dateKey, dayLabel } from '@/lib/date';
import { useGuestQuota } from '@/lib/guest-quota';
import { haptics } from '@/lib/haptics';
import { dayPlan, SLOT_EMOJI, slotMeals, useMealPlan, type MealSlot } from '@/lib/meal-plan';
import { MAX_CUSTOM, savePantry, usePantry } from '@/lib/pantry';
import { DIETS, useSettings } from '@/lib/settings';
import { useNow } from '@/lib/use-now';
import { findVegetable, searchVegetables, STAPLES, VEGETABLE_GROUPS, type Vegetable } from '@/lib/vegetables';
import { useTheme } from '@/theme';

const PLAN_SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Dinner'];
const without = (list: string[], item: string) => list.filter((x) => x !== item);
const flip = (list: string[], item: string) => (list.includes(item) ? without(list, item) : [...list, item]);

/** Pick the vegetables you have; AI plans 3–7 days with only those (web: app/kitchen/veg-planner). */
export default function WeekPlannerScreen() {
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const contentWidth = useWindowDimensions().width - spacing.lg * 2;
  const columns = Math.max(3, Math.floor(contentWidth / 130));
  const tileWidth = Math.floor((contentWidth - spacing.sm * (columns - 1)) / columns);
  const pantry = usePantry();
  const settings = useSettings();
  const quota = useGuestQuota();
  const today = dateKey(new Date(useNow(60_000)));
  const scroll = useRef<ScrollViewInstance>(null);

  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [start, setStart] = useState<'today' | 'tomorrow'>('today');
  const [dayCount, setDayCount] = useState<'3' | '5' | '7'>('7');
  const [overwrite, setOverwrite] = useState(false);
  const [planning, setPlanning] = useState(false);

  const visible = searchVegetables(query);
  const count = pantry.vegetableNames.length;
  const upcoming = pantry.lastDates.filter((d) => d >= today);

  const toggleVegetable = (id: string) => savePantry({ vegetables: flip(pantry.vegetables, id) });

  const addCustom = () => {
    const name = draft.trim().slice(0, 40);
    if (!name) return;
    const known = findVegetable(name);
    if (known) {
      if (!pantry.vegetables.includes(known.id)) toggleVegetable(known.id);
    } else if (!pantry.custom.some((c) => c.toLowerCase() === name.toLowerCase())) {
      savePantry({ custom: [...pantry.custom, name].slice(0, MAX_CUSTOM) });
    }
    setDraft('');
  };

  const plan = async () => {
    if (planning) return;
    setPlanning(true);
    const first = start === 'today' ? today : addDays(today, 1);
    const dates = Array.from({ length: Number(dayCount) }, (_, i) => addDays(first, i));
    const ok = await planWeekWithAI({ vegetables: pantry.vegetableNames, staples: pantry.stapleNames, dates, overwrite });
    setPlanning(false);
    if (ok) scroll.current?.scrollTo({ y: 0, animated: true });
  };

  const diet = settings.diet === 'none' ? '' : (DIETS.find((d) => d.id === settings.diet)?.label.toLowerCase() ?? '');
  const rules = [diet ? `Follows your ${diet} diet.` : '', settings.avoid.length ? `Avoids ${settings.avoid.join(', ')}.` : ''].filter(Boolean).join(' ');

  const section = (title: string, hint: string) => (
    <View>
      <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
        {title}
      </Text>
      <Text style={[type.caption, { color: colors.textMuted }]}>{hint}</Text>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScreenHeader title="Week planner" subtitle="Meals from the vegetables you bought" />
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl, gap: spacing.xxl }}>
        {upcoming.length ? <PlanPreview dates={upcoming} today={today} /> : null}

        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>{section('1. What did you bring home?', 'Tap every vegetable you have. Only these will be used.')}</View>
            {count ? (
              <Button variant="ghost" onPress={() => savePantry({ vegetables: [], custom: [] })}>
                Clear
              </Button>
            ) : null}
          </View>
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder="Search (aloo, palak…)"
            autoCorrect={false}
            accessibilityLabel="Search vegetables"
            icon={(color) => <Icon ios="magnifyingglass" android="search" color={color} />}
          />
          {VEGETABLE_GROUPS.map((group) => {
            const items = visible.filter((v) => v.group === group.id);
            if (!items.length) return null;
            return (
              <View key={group.id} style={{ gap: spacing.sm }}>
                <Text style={[type.label, { color: colors.textMuted }]}>{group.label}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {items.map((v) => (
                    <VegetableTile key={v.id} vegetable={v} width={tileWidth} selected={pantry.vegetables.includes(v.id)} onPress={() => toggleVegetable(v.id)} />
                  ))}
                </View>
              </View>
            );
          })}
          {visible.length ? null : <Text style={[type.body, { color: colors.textMuted }]}>No match. Add it below as your own vegetable.</Text>}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <TextField
                value={draft}
                onChangeText={setDraft}
                placeholder="Something else? e.g. Kohlrabi"
                maxLength={40}
                returnKeyType="done"
                onSubmitEditing={addCustom}
                accessibilityLabel="Add another vegetable"
              />
            </View>
            <Button variant="secondary" onPress={addCustom} disabled={!draft.trim() || pantry.custom.length >= MAX_CUSTOM}>
              Add
            </Button>
          </View>
          {pantry.custom.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {pantry.custom.map((c) => (
                <View
                  key={c}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.brandLight }}>
                  <Text style={[type.caption, { color: colors.brandText }]}>{c}</Text>
                  <IconButton ios="xmark" android="close" size={14} label={`Remove ${c}`} onPress={() => savePantry({ custom: without(pantry.custom, c) })} />
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ gap: spacing.md }}>
          {section('2. What’s in the pantry?', 'Oil, salt and dry spices are assumed. Tap to change the rest.')}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {STAPLES.map((s) => (
              <Chip
                key={s.id}
                emoji={s.emoji}
                label={s.name}
                selected={pantry.staples.includes(s.id)}
                onPress={() => savePantry({ staples: flip(pantry.staples, s.id) })}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: spacing.md }}>
          {section('3. Plan', 'Breakfast, lunch and dinner for each day.')}
          <Segmented
            options={[
              { value: 'today', label: 'From today' },
              { value: 'tomorrow', label: 'From tomorrow' },
            ]}
            value={start}
            onChange={setStart}
          />
          <Segmented
            options={[
              { value: '3', label: '3 days' },
              { value: '5', label: '5 days' },
              { value: '7', label: '7 days' },
            ]}
            value={dayCount}
            onChange={setDayCount}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Text style={[type.bodyStrong, { color: colors.textMain }]}>Replace planned meals</Text>
              <Text style={[type.caption, { color: colors.textMuted }]}>Off: only empty meals are filled</Text>
            </View>
            <Switch
              accessibilityLabel="Replace meals already planned on those days"
              value={overwrite}
              onValueChange={setOverwrite}
              trackColor={{ true: colors.brand, false: colors.borderLight }}
              thumbColor="#ffffff"
              ios_backgroundColor={colors.borderLight}
            />
          </View>
          {rules ? <Text style={[type.caption, { color: colors.textMuted }]}>{rules} Change this in Settings.</Text> : null}
        </View>
      </ScrollView>

      <View
        style={{
          gap: spacing.xs,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + spacing.md,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.bgPanel,
        }}>
        <Button
          onPress={plan}
          disabled={!count}
          loading={planning}
          loadingLabel="Planning your week"
          icon={<Icon ios="wand.and.stars" android="auto_awesome" size={18} color={colors.onBrand} />}>
          {count ? `Plan ${dayCount} days with ${count} vegetable${count === 1 ? '' : 's'}` : 'Pick your vegetables'}
        </Button>
        {quota.limited ? (
          <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
            {quota.remaining > 0 ? `Uses 1 free prompt (${quota.remaining} left)` : 'Sign in to plan with AI'}
          </Text>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

function VegetableTile({ vegetable: v, width, selected, onPress }: { vegetable: Vegetable; width: number; selected: boolean; onPress: () => void }) {
  const { colors, radius, spacing, type } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={v.hindi === v.name ? v.name : `${v.name}, ${v.hindi}`}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => ({
        width,
        alignItems: 'center',
        paddingHorizontal: spacing.xs,
        paddingVertical: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: selected ? colors.brand : colors.border,
        backgroundColor: selected ? colors.brandLight : pressed ? colors.bgHover : colors.bgCard,
      })}>
      {selected ? (
        <View style={{ position: 'absolute', top: 6, right: 6 }}>
          <Icon ios="checkmark.circle.fill" android="check_circle" size={16} color={colors.brandText} />
        </View>
      ) : null}
      <Text style={{ fontSize: 26 }}>{v.emoji}</Text>
      <Text style={[type.caption, { textAlign: 'center', fontFamily: type.bodyStrong.fontFamily, color: selected ? colors.brandText : colors.textMain }]}>{v.name}</Text>
      {v.hindi === v.name ? null : <Text style={[type.caption, { fontSize: 11, textAlign: 'center', color: colors.textMuted }]}>{v.hindi}</Text>}
    </Pressable>
  );
}

/** The last plan's remaining days, read live from the meal plan so edits show here too. */
function PlanPreview({ dates, today }: { dates: string[]; today: string }) {
  const { colors, radius, spacing, type } = useTheme();
  const plan = useMealPlan();
  return (
    <View style={{ gap: spacing.md }}>
      <View>
        <Text accessibilityRole="header" style={[type.heading, { color: colors.textMain }]}>
          Your plan
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>Tap a day to edit it in the meal plan.</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.lg }} contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
        {dates.map((date) => (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityHint="Opens this day in the meal plan"
            onPress={() => openPlanDay(date)}
            style={({ pressed }) => ({
              width: 250,
              gap: spacing.sm,
              padding: spacing.lg,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: pressed || date === today ? colors.brand : colors.border,
              backgroundColor: colors.bgCard,
            })}>
            <Text style={[type.bodyStrong, { color: colors.textMain }]}>{dayLabel(date, today)}</Text>
            {PLAN_SLOTS.map((slot) => {
              const meal = slotMeals(dayPlan(plan, date), slot)[0];
              return (
                <View key={slot} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text accessibilityLabel={slot}>{SLOT_EMOJI[slot]}</Text>
                  <Text style={[type.caption, { flex: 1, color: meal ? colors.textMain : colors.textMuted }]} numberOfLines={1}>
                    {meal ? `${meal.emoji ? `${meal.emoji} ` : ''}${meal.name}` : 'Nothing planned'}
                  </Text>
                </View>
              );
            })}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
