import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { EmptyState } from '@/components/ui/TabScreen';
import {
  addTimer,
  clearDoneTimers,
  formatClock,
  pauseTimer,
  removeTimer,
  resetTimer,
  resumeTimer,
  useTimers,
  type TimerView,
} from '@/lib/timers';
import { useTheme } from '@/theme';

const PRESETS = [
  { label: 'Soft egg', emoji: '🥚', minutes: 6 },
  { label: 'Pasta', emoji: '🍝', minutes: 10 },
  { label: 'Rice', emoji: '🍚', minutes: 18 },
  { label: 'Salmon', emoji: '🐟', minutes: 12 },
  { label: 'Tea', emoji: '🍵', minutes: 4 },
  { label: 'Stir fry', emoji: '🍳', minutes: 5 },
  { label: 'Bread', emoji: '🍞', minutes: 35 },
  { label: 'Simmer', emoji: '🫕', minutes: 45 },
];

/** Kitchen timers (web: app/kitchen/timer): presets, a custom timer, and everything running. */
export default function TimersScreen() {
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const timers = useTimers();
  const [label, setLabel] = useState('');
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('');

  const doneCount = timers.filter((t) => t.state === 'done').length;

  const startCustom = () => {
    const id = addTimer({ label: label.trim() || undefined, minutes: parseInt(minutes || '0', 10), seconds: parseInt(seconds || '0', 10) });
    if (id) {
      setLabel('');
      setMinutes('');
      setSeconds('');
    }
  };
  const canStart = parseInt(minutes || '0', 10) > 0 || parseInt(seconds || '0', 10) > 0;

  const field = { color: colors.textMain, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgCard, paddingHorizontal: spacing.md, paddingVertical: spacing.md };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.sm }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => router.back()} />
        <Text accessibilityRole="header" style={[type.title, { flex: 1, color: colors.textMain }]}>
          Timers
        </Text>
        {doneCount > 0 ? (
          <Button variant="ghost" onPress={clearDoneTimers} style={{ minHeight: 40 }}>
            Clear done
          </Button>
        ) : null}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.xl }}>
        {timers.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            {timers.map((t) => (
              <TimerCard key={t.id} timer={t} />
            ))}
          </View>
        ) : (
          <EmptyState emoji="⏱️" title="No timers running" message="Start one below, or tap a time in a recipe step. They keep running and ring even when the app is closed." />
        )}

        <View style={{ gap: spacing.md }}>
          <Text style={[type.label, { color: colors.textMuted }]}>Quick start</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {PRESETS.map((p) => (
              <Pressable
                key={p.label}
                accessibilityRole="button"
                accessibilityLabel={`Start a ${p.minutes} minute ${p.label} timer`}
                onPress={() => addTimer({ label: p.label, emoji: p.emoji, minutes: p.minutes })}
                style={({ pressed }) => ({
                  flexBasis: '23%',
                  flexGrow: 1,
                  alignItems: 'center',
                  gap: 2,
                  paddingVertical: spacing.md,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderColor: pressed ? colors.brand : colors.border,
                  backgroundColor: pressed ? colors.bgHover : colors.bgCard,
                })}>
                <Text style={{ fontSize: 24 }}>{p.emoji}</Text>
                <Text style={[type.caption, { color: colors.textMain, fontFamily: type.bodyStrong.fontFamily }]}>{p.label}</Text>
                <Text style={[type.caption, { color: colors.textMuted }]}>{p.minutes} min</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: spacing.md }}>
          <Text style={[type.label, { color: colors.textMuted }]}>Custom timer</Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="Label (optional)"
            placeholderTextColor={colors.textMuted}
            maxLength={60}
            accessibilityLabel="Timer label"
            style={[type.body, field]}
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <TextInput
              value={minutes}
              onChangeText={(v) => setMinutes(v.replace(/\D/g, '').slice(0, 3))}
              placeholder="Minutes"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              accessibilityLabel="Minutes"
              style={[type.body, field, { flex: 1, minWidth: 0 }]}
            />
            <TextInput
              value={seconds}
              onChangeText={(v) => setSeconds(v.replace(/\D/g, '').slice(0, 2))}
              placeholder="Seconds"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              accessibilityLabel="Seconds"
              style={[type.body, field, { flex: 1, minWidth: 0 }]}
            />
          </View>
          <Button onPress={startCustom} disabled={!canStart}>
            Start timer
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function TimerCard({ timer: t }: { timer: TimerView }) {
  const { colors, radius, spacing, type } = useTheme();
  const done = t.state === 'done';
  const running = t.state === 'running';

  return (
    <View
      style={{
        flexBasis: '47%',
        flexGrow: 1,
        alignItems: 'center',
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: done ? colors.rose : colors.border,
        backgroundColor: colors.bgCard,
      }}>
      <IconButton ios="xmark" android="close" label={`Remove ${t.label}`} size={16} onPress={() => removeTimer(t.id)} style={{ position: 'absolute', top: 2, right: 2 }} />
      <ProgressRing
        value={done ? 1 : t.progress}
        size={110}
        stroke={8}
        color={done ? colors.rose : colors.brand}
        label={`${t.label}: ${done ? 'done' : `${formatClock(t.remaining)} left`}`}>
        <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 22 }}>{done ? '🔔' : t.emoji}</Text>
        <Text maxFontSizeMultiplier={1.2} style={[type.heading, { color: colors.textMain, fontVariant: ['tabular-nums'] }]}>{done ? "Time's up" : formatClock(t.remaining)}</Text>
      </ProgressRing>
      <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]} numberOfLines={2}>
        {t.label}
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        {done ? (
          <IconButton ios="arrow.counterclockwise" android="restart_alt" label="Restart" variant="outline" size={18} onPress={() => { resetTimer(t.id); resumeTimer(t.id); }} />
        ) : (
          <>
            <IconButton
              ios={running ? 'pause.fill' : 'play.fill'}
              android={running ? 'pause' : 'play_arrow'}
              label={running ? 'Pause' : 'Resume'}
              variant="outline"
              active
              size={18}
              onPress={() => (running ? pauseTimer(t.id) : resumeTimer(t.id))}
            />
            <IconButton ios="arrow.counterclockwise" android="restart_alt" label="Reset" variant="outline" size={18} onPress={() => resetTimer(t.id)} />
          </>
        )}
      </View>
    </View>
  );
}
