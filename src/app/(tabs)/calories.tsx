import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { toast } from '@/components/ui/Toast';
import { GoalSheet } from '@/features/calories/GoalSheet';
import {
  addCalorieEntry,
  entriesFor,
  QUICK_FOODS,
  removeCalorieEntry,
  restoreCalorieEntry,
  totalFor,
  useCalorieLog,
  type CalorieEntry,
} from '@/lib/calories';
import { addDays, dateKey, dayLabel, parseDateKey } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { useSettings } from '@/lib/settings';
import { useNow } from '@/lib/use-now';
import { useTheme } from '@/theme';

/** Today's log, the daily goal ring, a 7-day view, quick add and the entries (web: app/kitchen/calories). */
export default function CaloriesScreen() {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const log = useCalorieLog();
  const today = dateKey(new Date(useNow(60_000)));

  const [offset, setOffset] = useState(0);
  const [goalOpen, setGoalOpen] = useState(false);

  const selected = addDays(today, offset);
  const entries = entriesFor(log, selected);
  const total = totalFor(log, selected);
  const goal = settings.dailyCalorieGoal || 2000;
  const remaining = goal - total;
  const over = remaining < 0;

  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    return { key, kcal: totalFor(log, key), label: parseDateKey(key).toLocaleDateString(undefined, { weekday: 'narrow' }) };
  });
  const logged = week.filter((d) => d.kcal > 0);
  const avg = logged.length ? Math.round(logged.reduce((s, d) => s + d.kcal, 0) / logged.length) : 0;
  const maxWeek = Math.max(goal, ...week.map((d) => d.kcal));

  const quickAdd = (food: (typeof QUICK_FOODS)[number]) => {
    const entry = addCalorieEntry({ name: food.name, calories: food.calories }, selected);
    toast(`${food.emoji} ${food.name} · ${food.calories} kcal`, {
      action: { label: 'Undo', onPress: () => removeCalorieEntry(selected, entry.id) },
    });
  };

  const remove = (entry: CalorieEntry) => {
    const removed = removeCalorieEntry(selected, entry.id);
    if (removed) {
      toast(`Removed ${entry.name}`, { tone: 'info', action: { label: 'Undo', onPress: () => restoreCalorieEntry(selected, removed.entry, removed.index) } });
    }
  };

  const entryOptions = (entry: CalorieEntry) => {
    haptics.longPress();
    Alert.alert(entry.name, `${entry.calories} kcal · ${entry.portion}`, [
      { text: 'Edit', onPress: () => router.push({ pathname: '/log-food', params: { date: selected, id: entry.id } }) },
      { text: 'Delete', style: 'destructive', onPress: () => remove(entry) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const card = {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgCard,
    boxShadow: shadows.card,
  } as const;

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bgBase }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + spacing.lg,
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.lg,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text accessibilityRole="header" style={[type.title, { color: colors.textMain }]}>
            Calories
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconButton ios="chevron.left" android="chevron_left" label="Previous day" onPress={() => setOffset((o) => o - 1)} />
            <Text style={[type.bodyStrong, { minWidth: 104, textAlign: 'center', color: colors.textMain }]} accessibilityLiveRegion="polite">
              {dayLabel(selected, today)}
            </Text>
            <IconButton ios="chevron.right" android="chevron_right" label="Next day" disabled={offset >= 0} onPress={() => setOffset((o) => Math.min(0, o + 1))} />
          </View>
        </View>

        {/* Ring + stats */}
        <View style={[card, { alignItems: 'center', gap: spacing.lg }]}>
          <ProgressRing
            value={total / goal}
            size={184}
            stroke={14}
            color={over ? colors.rose : colors.brand}
            label={`${total} of ${goal} calories${over ? `, ${-remaining} over` : ''}`}>
            <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: type.display.fontFamily, fontSize: 38, color: colors.textMain, fontVariant: ['tabular-nums'] }}>
              {total.toLocaleString()}
            </Text>
            <Text maxFontSizeMultiplier={1.2} style={[type.caption, { color: colors.textMuted }]}>of {goal.toLocaleString()} kcal</Text>
          </ProgressRing>
          <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>
            <Stat value={goal.toLocaleString()} label="Goal" onPress={() => setGoalOpen(true)} hint="Change your daily goal" />
            <Stat value={Math.abs(remaining).toLocaleString()} label={over ? 'Over' : 'Left'} color={over ? colors.rose : colors.brandText} />
            <Stat value={avg ? avg.toLocaleString() : '—'} label="7-day avg" />
          </View>
        </View>

        {/* Last 7 days against the goal line; tap a day to open it. */}
        <View style={card}>
          <Text style={[type.label, { color: colors.textMuted, marginBottom: spacing.md }]}>Last 7 days</Text>
          <View style={{ height: 110, flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, right: 0, bottom: (goal / maxWeek) * 110, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.borderLight }}
            />
            {week.map((d, i) => {
              const isSelected = d.key === selected;
              const height = Math.max(d.kcal ? 6 : 3, (d.kcal / maxWeek) * 110);
              return (
                <Pressable
                  key={d.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${dayLabel(d.key, today)}: ${d.kcal} calories`}
                  onPress={() => setOffset(i - 6)}
                  style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                  <View
                    style={{
                      height,
                      borderRadius: 6,
                      backgroundColor: d.kcal > goal ? colors.rose : isSelected ? colors.brand : colors.brandGlow,
                    }}
                  />
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
            {week.map((d) => (
              <Text
                key={d.key}
                style={[type.caption, { flex: 1, textAlign: 'center', color: d.key === selected ? colors.brandText : colors.textMuted }]}>
                {d.label}
              </Text>
            ))}
          </View>
        </View>

        {/* Quick add */}
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[type.label, { color: colors.textMuted }]}>Quick add</Text>
            <Button
              onPress={() => router.push({ pathname: '/log-food', params: { date: selected } })}
              icon={<Icon ios="plus" android="add" size={16} color={colors.onBrand} />}
              style={{ minHeight: 40 }}>
              Log food
            </Button>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {QUICK_FOODS.map((f) => (
              <Pressable
                key={f.name}
                accessibilityRole="button"
                accessibilityLabel={`Add ${f.name}, ${f.calories} calories`}
                onPress={() => quickAdd(f)}
                style={({ pressed }) => ({
                  flexBasis: '23%',
                  flexGrow: 1,
                  alignItems: 'center',
                  paddingVertical: spacing.md,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderColor: pressed ? colors.brand : colors.border,
                  backgroundColor: pressed ? colors.bgHover : colors.bgCard,
                })}>
                <Text style={{ fontSize: 24 }}>{f.emoji}</Text>
                <Text style={[type.caption, { color: colors.textMain, fontFamily: type.bodyStrong.fontFamily }]}>{f.name}</Text>
                <Text style={[type.caption, { color: colors.textMuted }]}>{f.calories}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Entries */}
        <View style={{ gap: spacing.sm }}>
          <Text style={[type.label, { color: colors.textMuted }]}>
            {dayLabel(selected, today)} · {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
          </Text>
          {entries.length === 0 ? (
            <View style={[card, { alignItems: 'center', gap: spacing.xs }]}>
              <Text style={{ fontSize: 36 }} accessibilityElementsHidden importantForAccessibility="no">
                🍽️
              </Text>
              <Text style={[type.bodyStrong, { color: colors.textMain }]}>Nothing logged yet</Text>
              <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>
                Tap a quick food, or Log food and let AI estimate the calories.
              </Text>
            </View>
          ) : (
            <View style={[card, { paddingVertical: spacing.xs }]}>
              {entries.map((e, i) => (
                <Pressable
                  key={e.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${e.name}, ${e.portion}, ${e.calories} calories at ${e.time}`}
                  accessibilityHint="Opens edit"
                  // VoiceOver reads the row as one button, so delete is an action on it.
                  accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
                  onAccessibilityAction={() => remove(e)}
                  onPress={() => router.push({ pathname: '/log-food', params: { date: selected, id: e.id } })}
                  onLongPress={() => entryOptions(e)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingVertical: spacing.md,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: colors.border,
                    opacity: pressed ? 0.6 : 1,
                  })}>
                  <View style={{ flex: 1 }}>
                    <Text style={[type.bodyStrong, { color: colors.textMain }]} numberOfLines={1}>
                      {e.name}
                    </Text>
                    <Text style={[type.caption, { color: colors.textMuted }]}>
                      {e.portion}
                      {e.time ? ` · ${e.time}` : ''}
                    </Text>
                  </View>
                  <Text style={[type.bodyStrong, { color: colors.rose, fontVariant: ['tabular-nums'] }]}>{e.calories} kcal</Text>
                  <IconButton ios="trash" android="delete" label={`Delete ${e.name}`} size={18} onPress={() => remove(e)} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <GoalSheet open={goalOpen} goal={goal} onClose={() => setGoalOpen(false)} />
    </>
  );
}

function Stat({ value, label, color, onPress, hint }: { value: string; label: string; color?: string; onPress?: () => void; hint?: string }) {
  const { colors, type } = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text style={[type.heading, { color: color ?? colors.textMain, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text style={[type.caption, { color: colors.textMuted }]}>{label}</Text>
        {onPress ? <Icon ios="pencil" android="edit" size={13} color={colors.brandText} /> : null}
      </View>
    </Pressable>
  );
}
