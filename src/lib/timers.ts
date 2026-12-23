import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { toast } from '@/components/ui/Toast';

import { uid } from './recipes';
import { KEYS, readJSON, updateJSON, useStored } from './store';
import { useNow } from './use-now';

/**
 * Kitchen timers (port of the web's `context/TimersContext.jsx`), stored under
 * `flavourai_timers` with the same shape.
 *
 * A running timer stores its end time (`endsAt`), so the time left is always
 * `endsAt - now`: right after a reload, a tab switch or an hour in the
 * background. Each running timer also has a local notification scheduled for
 * its end, so it rings even when the app is closed.
 */

export type TimerState = 'running' | 'paused' | 'done';

export type Timer = {
  id: string;
  label: string;
  emoji: string;
  /** Where it was started: 'manual' | 'cook' | 'chat' | 'recipe'. */
  source: string;
  /** Stable name a caller can find or clear its own timers by, e.g. "cook:<recipe>:step:2:8 min". */
  ref?: string;
  totalMs: number;
  remainingMs: number;
  endsAt: number | null;
  state: TimerState;
};

export type TimerView = Timer & { /** Seconds left. */ remaining: number; /** 0 → 1. */ progress: number };

const MAX_TIMERS = 12;
const CHANNEL = 'timers';
const NO_TIMERS: Timer[] = [];

/** Saved timers, leaving out any that are damaged (they'd show NaN and never finish). */
const asTimers = (v: unknown): Timer[] =>
  Array.isArray(v) ? (v as Timer[]).filter((t) => t?.id && t.totalMs > 0 && (t.state === 'running' ? Number(t.endsAt) > 0 : t.remainingMs >= 0)) : NO_TIMERS;
const read = () => asTimers(readJSON<Timer[]>(KEYS.timers, NO_TIMERS));
const edit = (fn: (list: Timer[]) => Timer[]) => updateJSON<Timer[]>(KEYS.timers, NO_TIMERS, (list) => fn(asTimers(list)));

/* ── Notifications ────────────────────────────────────────────────────── */

const canNotify = Platform.OS !== 'web';

if (canNotify) {
  // Show the alert with sound even while the app is open: a timer going off should be heard.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

let channel: Promise<unknown> | null = null;
let prompt: Promise<boolean> | null = null;

/**
 * Asked at most once per run, the first time a timer starts (timers started together share the prompt), but checked
 * every time, so allowing it later in the phone's settings works. Without it, timers still run and toast in the app.
 */
async function ensurePermission(): Promise<boolean> {
  if (!canNotify) return false;
  try {
    if (Platform.OS === 'android') {
      channel ??= Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Kitchen timers',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 300, 200, 300],
      });
      await channel;
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain && !prompt) return false;
    prompt ??= Notifications.requestPermissionsAsync().then((result) => result.granted);
    return await prompt;
  } catch {
    channel = null; // try again with the next timer
    prompt = null;
    return false;
  }
}

const notificationId = (id: string) => `timer-${id}`;

const isRunning = (id: string, endsAt?: number) =>
  read().some((t) => t.id === id && t.state === 'running' && (endsAt === undefined || t.endsAt === endsAt));

async function scheduleAlarm(timer: Timer) {
  if (!timer.endsAt || !(await ensurePermission())) return;
  // The permission prompt can sit there for a while: the timer may have been paused or removed since.
  if (!isRunning(timer.id, timer.endsAt)) return;
  const ms = Math.max(1000, timer.endsAt - Date.now());
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: notificationId(timer.id),
      content: { title: `${timer.emoji} Time's up!`, body: timer.label, sound: 'default' },
      trigger:
        Platform.OS === 'android'
          ? // Alarm-clock delivery: battery saving would otherwise hold a timer back by minutes.
            // Needs the exact-alarm permissions in app.json.
            { type: Notifications.SchedulableTriggerInputTypes.DATE, date: Date.now() + ms, channelId: CHANNEL, delivery: 'alarmClock' }
          : { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.round(ms / 1000) },
    });
  } catch (error) {
    console.warn('[timers] could not schedule the alarm', error);
  }
  // Stopped while it was being scheduled: the cancel came too early to catch it.
  if (!isRunning(timer.id)) cancelAlarm(timer.id);
}

function cancelAlarm(id: string) {
  if (!canNotify) return;
  Notifications.cancelScheduledNotificationAsync(notificationId(id)).catch(() => {});
}

/* ── Actions ──────────────────────────────────────────────────────────── */

type NewTimer = { label?: string; emoji?: string; minutes?: number; seconds?: number; autoStart?: boolean; source?: string; ref?: string };

/** Starts (or adds paused) a timer. A `ref` that already exists returns that timer instead of a duplicate. */
export function addTimer({ label, emoji = '⏱️', minutes = 0, seconds = 0, autoStart = true, source = 'manual', ref }: NewTimer): string | null {
  const totalMs = Math.round((Number(minutes) * 60 + Number(seconds)) * 1000);
  if (!(totalMs > 0)) return null;
  if (ref) {
    const existing = read().find((t) => t.ref === ref);
    if (existing) return existing.id;
  }
  const timer: Timer = {
    id: uid(),
    label: String(label || `${Math.round(totalMs / 60000)} min timer`).slice(0, 60),
    emoji,
    source,
    ...(ref ? { ref: ref.slice(0, 160) } : {}),
    totalMs,
    remainingMs: totalMs,
    endsAt: autoStart ? Date.now() + totalMs : null,
    state: autoStart ? 'running' : 'paused',
  };
  edit((list) => {
    const next = [timer, ...list];
    while (next.length > MAX_TIMERS) {
      // Make room by dropping a finished timer before one that's still counting.
      const done = next.map((t) => t.state).lastIndexOf('done');
      const [dropped] = next.splice(done > 0 ? done : next.length - 1, 1);
      cancelAlarm(dropped.id);
    }
    return next;
  });
  if (autoStart) void scheduleAlarm(timer);
  return timer.id;
}

export function pauseTimer(id: string) {
  const now = Date.now();
  edit((list) =>
    list.map((t) => (t.id === id && t.state === 'running' && t.endsAt ? { ...t, state: 'paused', remainingMs: Math.max(0, t.endsAt - now), endsAt: null } : t)),
  );
  cancelAlarm(id);
}

export function resumeTimer(id: string) {
  const now = Date.now();
  let resumed: Timer | null = null;
  edit((list) =>
    list.map((t) => {
      if (t.id !== id || t.state !== 'paused') return t;
      resumed = { ...t, state: 'running', endsAt: now + t.remainingMs };
      return resumed;
    }),
  );
  if (resumed) void scheduleAlarm(resumed);
}

export function resetTimer(id: string) {
  edit((list) => list.map((t) => (t.id === id ? { ...t, state: 'paused', remainingMs: t.totalMs, endsAt: null } : t)));
  cancelAlarm(id);
}

export function removeTimer(id: string) {
  edit((list) => list.filter((t) => t.id !== id));
  cancelAlarm(id);
}

/** Remove every timer whose ref starts with `prefix` (e.g. one recipe's cook timers). */
export function removeTimersByRef(prefix: string) {
  if (!prefix) return;
  read()
    .filter((t) => t.ref?.startsWith(prefix))
    .forEach((t) => cancelAlarm(t.id));
  edit((list) => list.filter((t) => !t.ref?.startsWith(prefix)));
}

export function clearDoneTimers() {
  edit((list) => list.filter((t) => t.state !== 'done'));
}

/** Remove every timer and its scheduled notification. */
export function removeAllTimers() {
  read().forEach((t) => cancelAlarm(t.id));
  edit(() => []);
}

/** Marks timers that have run out as done; a toast says so while the app is open. */
function settleDue(announce: boolean) {
  const now = Date.now();
  const due = read().filter((t) => t.state === 'running' && t.endsAt !== null && t.endsAt <= now);
  if (!due.length) return;
  const ids = new Set(due.map((t) => t.id));
  edit((list) => list.map((t) => (ids.has(t.id) ? { ...t, state: 'done', endsAt: null, remainingMs: 0 } : t)));
  if (announce) due.forEach((t) => toast(`${t.emoji} ${t.label} — time's up!`, { tone: 'success' }));
}

/* ── Hooks ────────────────────────────────────────────────────────────── */

/** Every timer with its time left, ticking once a second while any runs. */
export function useTimers(): TimerView[] {
  const timers = asTimers(useStored<Timer[]>(KEYS.timers, NO_TIMERS));
  const anyRunning = timers.some((t) => t.state === 'running');
  const now = useNow(anyRunning ? 1000 : 60_000);
  return timers.map((t) => {
    // `now` can lag behind the moment the timer started, so never show more than it started with.
    const remainingMs = t.state === 'running' && t.endsAt ? Math.min(t.remainingMs, Math.max(0, t.endsAt - now)) : t.remainingMs;
    return { ...t, remaining: Math.ceil(remainingMs / 1000), progress: t.totalMs ? 1 - remainingMs / t.totalMs : 0 };
  });
}

/** Mount once in the app: finishes timers that ran out (while open, or while the app was away). */
export function useTimerTicker(): void {
  const anyRunning = asTimers(useStored<Timer[]>(KEYS.timers, NO_TIMERS)).some((t) => t.state === 'running');

  useEffect(() => {
    if (!anyRunning) return;
    settleDue(true);
    const id = setInterval(() => settleDue(true), 500);
    return () => clearInterval(id);
  }, [anyRunning]);

  useEffect(() => {
    // Back from the background: the notification already rang, so no toast as well.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') settleDue(false);
    });
    return () => sub.remove();
  }, []);
}

/** 125 → "02:05", 3725 → "1:02:05" */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const mm = String(m).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
