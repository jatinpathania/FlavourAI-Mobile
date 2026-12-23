import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { Alert, PanResponder, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Stepper } from '@/components/ui/Stepper';
import { EmptyState } from '@/components/ui/TabScreen';
import { toast } from '@/components/ui/Toast';
import { RecipePhoto } from '@/features/recipes/RecipePhoto';
import { StatChips } from '@/features/recipes/StatChips';
import { finishCooking, updateCookSession, useActiveRecipe, useCookSession, useStreak } from '@/lib/cooking';
import { haptics } from '@/lib/haptics';
import { hasQuantities, parseDurations, scaleIngredient, type Duration } from '@/lib/recipe-parse';
import { BASE_SERVINGS, normalizeRecipe, type Recipe } from '@/lib/recipes';
import { updateSettings, useSettings } from '@/lib/settings';
import { addTimer, formatClock, pauseTimer, removeTimersByRef, resumeTimer, useTimers, type TimerView } from '@/lib/timers';
import { useNow } from '@/lib/use-now';
import { useTheme } from '@/theme';

const MAX_SERVINGS = 12;
const KEEP_AWAKE_TAG = 'cook';

// One cook screen at a time, so the swipe responder lives at module level; the screen
// swaps in its latest handler after each render (a responder recreated mid-gesture would lose it).
const swipeHandler: { current: (dx: number) => void } = { current: () => {} };
const swipe = PanResponder.create({
  onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
  onPanResponderRelease: (_, g) => {
    if (Math.abs(g.dx) > 60) swipeHandler.current(g.dx);
  },
});

/** Whole-recipe time: the stated time, else the sum of the timed steps (web: totalMinutesFor). */
const totalMinutesFor = (recipe: Recipe) => {
  if (recipe.minutes && recipe.minutes > 0) return recipe.minutes;
  const sum = recipe.steps.reduce((s, step) => s + parseDurations(step).reduce((n, d) => n + d.minutes, 0), 0);
  return sum > 0 ? Math.round(sum) : 0;
};

/**
 * Cook mode (web: app/kitchen/cook/page.jsx): an overview with Start, then one
 * big step at a time — swipe or tap through, step timers (auto-started when
 * you reach a timed step), screen kept awake, and Finish logs the cook to the
 * history / streak. Progress lives in `flavourai_cook_progress`, so leaving
 * and coming back picks up where you were.
 */
export default function CookScreen() {
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const stored = useActiveRecipe();
  const session = useCookSession();
  const timers = useTimers();
  const streak = useStreak();
  const now = useNow(1000);

  const [servingsChoice, setServings] = useState<number | null>(null);
  const [keepAwake, setKeepAwake] = useState(true);
  const [showIngredients, setShowIngredients] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [celebrate, setCelebrate] = useState<{ name: string; emoji: string; seconds: number } | null>(null);

  const recipe = stored ? normalizeRecipe(stored) : null;
  const steps = recipe?.steps ?? [];
  const progress = session && recipe && session.key === recipe.key ? session : null;
  const cooking = !!(progress?.startedAt && !progress.finishedAt);
  const current = Math.min(Math.max(progress?.step ?? 0, 0), Math.max(steps.length - 1, 0));
  const done = new Set(progress?.done ?? []);
  const elapsed = cooking && progress?.startedAt ? Math.max(0, Math.floor((now - new Date(progress.startedAt).getTime()) / 1000)) : 0;

  // Every timer this cook starts carries a ref under this prefix, so it can be found and cleared.
  const refBase = recipe ? `cook:${recipe.key}:` : '';
  const stepRef = (i: number, d: Duration) => `${refBase}step:${i}:${d.label}`;
  const timerFor = (i: number, d: Duration) => timers.find((t) => t.ref === stepRef(i, d));
  const totalTimer = timers.find((t) => t.ref === `${refBase}total`);
  const autoTimers = settings.autoStepTimers !== false;

  const startStepTimer = (i: number, d: Duration) =>
    addTimer({ label: `Step ${i + 1} · ${d.label}`, emoji: recipe?.emoji || '🍳', minutes: d.minutes, source: 'cook', ref: stepRef(i, d) });

  /* Screen stays on while cooking. */
  useEffect(() => {
    if (!cooking || !keepAwake) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [cooking, keepAwake]);

  /* Arriving at a timed step starts its timer once (going back, or reopening, never restarts it). */
  const autoStartStep = useEffectEvent(() => {
    if (!recipe || !autoTimers) return;
    const timed = progress?.timed ?? [];
    if (timed.includes(current)) return;
    const durations = parseDurations(steps[current] ?? '');
    if (!durations.length) return;
    durations.forEach((d) => startStepTimer(current, d));
    updateCookSession({ timed: [...timed, current] });
    toast(`Step ${current + 1} timer started: ${durations.map((d) => d.label).join(' + ')}`, { tone: 'info' });
  });
  useEffect(() => {
    if (cooking) autoStartStep();
  }, [cooking, current, autoTimers]);

  /* A timed step is complete once its timers have run out (or it's ticked). */
  const timersFinished = (i: number) => {
    const durations = parseDurations(steps[i] ?? '');
    return durations.length > 0 && durations.every((d) => timerFor(i, d)?.state === 'done');
  };
  const stepComplete = (i: number) => done.has(i) || timersFinished(i);

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(steps.length - 1, i));
    if (next !== current) haptics.select();
    setDirection(next >= current ? 1 : -1);
    updateCookSession({ step: next });
  };

  /** The main button: tick this step and turn the page. */
  const doneAndNext = () => {
    const set = new Set(done);
    set.add(current);
    updateCookSession({ done: [...set] });
    if (current < steps.length - 1) goTo(current + 1);
  };

  const toggleDone = (i: number) => {
    haptics.select();
    const set = new Set(done);
    if (set.has(i)) set.delete(i);
    else set.add(i);
    updateCookSession({ done: [...set] });
  };

  /* Swipe: left = next (only once this step is complete), right = back. */
  useEffect(() => {
    swipeHandler.current = (dx) => {
      if (dx < 0 && current < steps.length - 1) {
        if (stepComplete(current)) goTo(current + 1);
        else toast('Tick this step (or wait for its timer) to move on', { tone: 'info' });
      } else if (dx > 0 && current > 0) goTo(current - 1);
    };
  });

  if (!recipe || steps.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgBase, paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg }}>
        <IconButton ios="xmark" android="close" label="Close" onPress={() => router.back()} />
        <EmptyState emoji="🍳" title="Nothing on the stove" message="Pick a recipe and tap Cook to start." />
      </View>
    );
  }

  const base = recipe.servings ?? BASE_SERVINGS;
  const servings = servingsChoice ?? base;
  const scalable = hasQuantities(recipe.ingredients);
  const ingredients = recipe.ingredients.map((line) => scaleIngredient(line, servings / base, settings.units));
  const totalMinutes = totalMinutesFor(recipe);

  const start = () => {
    removeTimersByRef(refBase); // leftovers from an earlier attempt
    updateCookSession({
      key: recipe.key,
      total: steps.length,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      step: 0,
      done: [],
      timed: [],
    });
    if (totalMinutes > 0) {
      addTimer({ label: `${recipe.name} · ready`, emoji: recipe.emoji, minutes: totalMinutes, source: 'cook', ref: `${refBase}total` });
    }
  };

  const startOver = () => {
    removeTimersByRef(refBase);
    updateCookSession({ startedAt: null, step: 0, done: [], timed: [] });
  };

  // It sits under the main button, where a wet thumb can hit it by accident.
  const confirmStartOver = () =>
    Alert.alert('Start over?', 'Your progress and this recipe’s timers will be cleared.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start over', style: 'destructive', onPress: startOver },
    ]);

  const finish = () => {
    removeTimersByRef(refBase);
    finishCooking();
    haptics.success();
    setCelebrate({ name: recipe.name, emoji: recipe.emoji, seconds: elapsed });
  };

  /* ── Finished ───────────────────────────────────────────────────────── */
  if (celebrate) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgBase, padding: spacing.xl, paddingTop: insets.top + spacing.xl, justifyContent: 'center', gap: spacing.lg }}>
        <Text style={{ fontSize: 80, textAlign: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
          {celebrate.emoji}
        </Text>
        <Text accessibilityRole="header" style={[type.display, { color: colors.textMain, textAlign: 'center' }]}>
          Nice cooking!
        </Text>
        <Text style={[type.body, { color: colors.textMuted, textAlign: 'center' }]}>
          {celebrate.name} is done{celebrate.seconds > 0 ? ` in ${formatClock(celebrate.seconds)}` : ''}.
        </Text>
        <View style={{ alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.brandLight }}>
          <Text style={[type.title, { color: colors.brandText }]}>🔥 {streak.count}-day streak</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {streak.week.map((d) => (
              <View key={d.key} style={{ alignItems: 'center', gap: 4 }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: d.cooked ? colors.brand : colors.border }} />
                <Text style={[type.caption, { color: colors.textMuted }]}>{d.label}</Text>
              </View>
            ))}
          </View>
        </View>
        <Button onPress={() => router.back()}>Done</Button>
      </View>
    );
  }

  /* ── Overview, before Start ─────────────────────────────────────────── */
  if (!cooking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bgBase }}>
        <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
          <RecipePhoto recipe={recipe} emojiSize={80} style={{ height: 220 + insets.top }} />
          <View style={{ padding: spacing.lg, gap: spacing.lg }}>
            <View style={{ gap: spacing.sm }}>
              <Text style={[type.label, { color: colors.brandText }]}>Ready to cook</Text>
              <Text accessibilityRole="header" style={[type.display, { color: colors.textMain }]}>
                {recipe.name}
              </Text>
              <StatChips recipe={recipe} />
              <Text style={[type.body, { color: colors.textMuted }]}>
                {steps.length} steps{totalMinutes ? ` · about ${totalMinutes} min` : ''}. The screen stays on while you cook
                {autoTimers ? ', and step timers start by themselves' : ''}.
              </Text>
            </View>
            {scalable ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Stepper value={servings} onChange={setServings} min={1} max={MAX_SERVINGS} label={`${servings} serving${servings === 1 ? '' : 's'}`} />
              </View>
            ) : null}
            <IngredientList lines={ingredients} />
          </View>
        </ScrollView>
        <View style={{ position: 'absolute', top: insets.top + spacing.sm, left: spacing.lg }}>
          <IconButton ios="xmark" android="close" label="Close" variant="overlay" onPress={() => router.back()} />
        </View>
        <View style={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bgPanel }}>
          <Button onPress={start} icon={<Icon ios="play.fill" android="play_arrow" size={18} color={colors.onBrand} />}>
            Start cooking
          </Button>
        </View>
      </View>
    );
  }

  /* ── Cooking ─────────────────────────────────────────────────────────── */
  const isLast = current === steps.length - 1;
  const stepDurations = parseDurations(steps[current]);
  const pct = done.size / steps.length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBase, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
        <IconButton ios="xmark" android="close" label="Close cook mode (your progress is saved)" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={[type.bodyStrong, { color: colors.textMain }]} numberOfLines={1}>
            {recipe.emoji} {recipe.name}
          </Text>
          <Text style={[type.caption, { color: colors.textMuted, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
            {formatClock(elapsed)}
            {totalTimer && totalTimer.state !== 'done' ? ` · ${Math.ceil(totalTimer.remaining / 60)} min left` : ' cooking'}
          </Text>
        </View>
        <IconButton
          ios={keepAwake ? 'sun.max.fill' : 'sun.max'}
          android={keepAwake ? 'light_mode' : 'brightness_low'}
          label={keepAwake ? 'Screen kept awake. Tap to allow sleep' : 'Screen may sleep. Tap to keep it awake'}
          active={keepAwake}
          onPress={() => setKeepAwake((v) => !v)}
        />
        <IconButton
          ios="timer"
          android="timer"
          label={autoTimers ? 'Step timers start by themselves. Tap to turn off' : 'Step timers are manual. Tap to start them automatically'}
          active={autoTimers}
          onPress={() => updateSettings({ autoStepTimers: !autoTimers })}
        />
        <IconButton
          ios="list.bullet"
          android="format_list_bulleted"
          label={showIngredients ? 'Hide ingredients' : 'Show ingredients'}
          active={showIngredients}
          onPress={() => setShowIngredients((v) => !v)}
        />
      </View>

      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Steps done"
        accessibilityValue={{ min: 0, max: steps.length, now: done.size }}
        style={{ height: 4, marginHorizontal: spacing.lg, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: colors.brand }} />
      </View>

      {/* Step dots: jump back freely; forward only past completed steps. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingVertical: spacing.md }}>
        {steps.map((_, i) => {
          let reachable = i <= current;
          if (!reachable) {
            reachable = true;
            for (let j = current; j < i; j++) if (!stepComplete(j)) reachable = false;
          }
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Step ${i + 1}${done.has(i) ? ', done' : ''}${i === current ? ', current' : ''}`}
              accessibilityState={{ disabled: !reachable, selected: i === current }}
              disabled={!reachable}
              onPress={() => goTo(i)}
              hitSlop={{ top: 14, bottom: 14, left: 3, right: 3 }}
              style={{
                width: i === current ? 22 : 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: i === current ? colors.brand : done.has(i) ? colors.brandHover : colors.border,
                opacity: reachable ? 1 : 0.5,
              }}
            />
          );
        })}
      </View>

      <ScrollView {...swipe.panHandlers} contentContainerStyle={{ flexGrow: 1, padding: spacing.xl, gap: spacing.xl }}>
        {showIngredients ? (
          <View style={{ gap: spacing.md }}>
            {scalable ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Stepper value={servings} onChange={setServings} min={1} max={MAX_SERVINGS} label={`${servings} serving${servings === 1 ? '' : 's'}`} />
              </View>
            ) : null}
            <IngredientList lines={ingredients} />
          </View>
        ) : null}

        <Animated.View key={current} entering={(direction > 0 ? FadeInRight : FadeInLeft).duration(220)} style={{ gap: spacing.lg }}>
          <Text style={[type.label, { color: colors.brandText }]}>
            Step {current + 1} of {steps.length}
          </Text>
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={{ fontFamily: type.heading.fontFamily, fontSize: 26, lineHeight: 37, color: colors.textMain }}>
            {steps[current]}
          </Text>

          {stepDurations.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {stepDurations.map((d) => (
                <StepTimerChip key={d.label} duration={d} timer={timerFor(current, d)} onStart={() => startStepTimer(current, d)} />
              ))}
            </View>
          ) : null}

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done.has(current) }}
            onPress={() => toggleDone(current)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start', paddingVertical: spacing.xs }}>
            <Icon
              ios={done.has(current) ? 'checkmark.circle.fill' : 'circle'}
              android={done.has(current) ? 'check_circle' : 'radio_button_unchecked'}
              size={24}
              color={done.has(current) ? colors.brandText : colors.textMuted}
            />
            <Text style={[type.bodyStrong, { color: done.has(current) ? colors.brandText : colors.textMuted }]}>
              {done.has(current) ? 'Step done' : 'Mark this step done'}
            </Text>
          </Pressable>
        </Animated.View>

        <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center', marginTop: 'auto' }]}>Swipe to move between steps</Text>
      </ScrollView>

      <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md }}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button variant="secondary" onPress={() => goTo(current - 1)} disabled={current === 0} style={{ flex: 1 }}>
            Back
          </Button>
          {isLast ? (
            <Button onPress={finish} icon={<Icon ios="checkmark" android="check" size={18} color={colors.onBrand} />} style={{ flex: 2 }}>
              Finish
            </Button>
          ) : (
            <Button onPress={doneAndNext} style={{ flex: 2 }}>
              Done · next step
            </Button>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={confirmStartOver}
          style={({ pressed }) => ({ alignSelf: 'center', minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.lg, opacity: pressed ? 0.6 : 1 })}>
          <Text style={[type.caption, { color: colors.textMuted }]}>Start over</Text>
        </Pressable>
      </View>
    </View>
  );
}

function IngredientList({ lines }: { lines: string[] }) {
  const { colors, radius, spacing, type } = useTheme();
  return (
    <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgCard, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }}>
      {lines.map((line, i) => (
        <View
          key={`${i}-${line}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand }} />
          <Text style={[type.body, { flex: 1, color: colors.textMain }]}>{line}</Text>
        </View>
      ))}
    </View>
  );
}

/** A step's time: tap to start, then it counts down (tap to pause / resume). */
function StepTimerChip({ duration, timer, onStart }: { duration: Duration; timer: TimerView | undefined; onStart: () => void }) {
  const { colors, radius, spacing, type } = useTheme();
  const state = timer?.state;
  const label =
    state === 'done' ? `${duration.label} · done` : state ? formatClock(timer!.remaining) : `Start ${duration.label} timer`;
  const onPress = () => {
    if (!timer) onStart();
    else if (state === 'running') pauseTimer(timer.id);
    else if (state === 'paused') resumeTimer(timer.id);
  };
  const tint = state === 'done' ? colors.rose : colors.brandText;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={state === 'running' ? `${label} left. Tap to pause` : state === 'paused' ? `${label} left, paused. Tap to resume` : label}
      onPress={onPress}
      disabled={state === 'done'}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        backgroundColor: pressed ? colors.brandGlow : `${tint}22`,
      })}>
      <Icon
        ios={state === 'running' ? 'pause.fill' : state === 'done' ? 'bell.fill' : 'play.fill'}
        android={state === 'running' ? 'pause' : state === 'done' ? 'notifications_active' : 'play_arrow'}
        size={18}
        color={tint}
      />
      <Text style={[type.bodyStrong, { color: tint, fontVariant: ['tabular-nums'] }]}>{label}</Text>
    </Pressable>
  );
}
