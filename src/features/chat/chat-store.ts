import { useSyncExternalStore } from 'react';

import { ApiError, errorMessage, GuestLimitError, NetworkError } from '@/lib/api';
import { chatApi, type ChatTurn } from '@/lib/chat-api';
import { guestQuota } from '@/lib/guest-quota';
import { uid } from '@/lib/recipes';
import { getSession } from '@/lib/session';
import { addTimer } from '@/lib/timers';
import { KEYS, readJSON, useStored, writeJSON } from '@/lib/store';

/**
 * The kitchen chat: transcript on the device (`flavour:chat`, last 40
 * messages, cleared on sign-out) and the send flow, ported from the web's
 * `app/kitchen/page.jsx`. Module-level, so a reply that lands while you're on
 * another tab still arrives.
 */

export type ChatMessage = {
  id: string;
  role: 'user' | 'ai';
  content: string;
  /** A failed reply, shown in red. */
  error?: boolean;
  /** The "food and cooking only" refusal. */
  offTopic?: boolean;
  /** A note from the app, not the AI: kept out of the history sent to the AI. */
  local?: boolean;
  /** On a failed reply that's worth retrying: the question to send again. */
  retry?: string;
};

const MAX_KEPT = 40;
const HISTORY_TURNS = 8;
const NO_MESSAGES: ChatMessage[] = [];

const LAST_PROMPT_NOTICE = 'That was your last free prompt. **Sign in** or create a free account to keep cooking with AI.';
const GUEST_LIMIT_REPLY = "You've used your free prompts. **Sign in** to keep cooking with AI — it's free.";

const asList = (v: unknown): ChatMessage[] => (Array.isArray(v) ? (v as ChatMessage[]) : NO_MESSAGES);
const readChat = () => asList(readJSON<ChatMessage[]>(KEYS.chat, NO_MESSAGES));
const writeChat = (list: ChatMessage[]) => writeJSON(KEYS.chat, list.slice(-MAX_KEPT));
const appendChat = (...items: ChatMessage[]) => writeChat([...readChat(), ...items]);

export const useChatMessages = (): ChatMessage[] => asList(useStored<ChatMessage[]>(KEYS.chat, NO_MESSAGES));

/* ── "Is the AI typing?" ──────────────────────────────────────────────── */

/** The question being answered. After a sign-out or a cleared chat it's no longer waited for, even if the request still runs. */
let pending: { who: string; id: string } | null = null;
const busyListeners = new Set<() => void>();
const setPending = (next: typeof pending) => {
  pending = next;
  busyListeners.forEach((listener) => listener());
};

/** Whose conversation this is. */
const owner = () => {
  const { status, user } = getSession();
  return status === 'signedIn' ? (user?._id ?? 'user') : status;
};

const isWaitingFor = (question: { who: string; id: string }) => question.who === owner() && readChat().some((m) => m.id === question.id);
const isBusy = () => pending !== null && isWaitingFor(pending);

export function useChatBusy(): boolean {
  return useSyncExternalStore(
    (listener) => {
      busyListeners.add(listener);
      return () => busyListeners.delete(listener);
    },
    isBusy,
    () => false,
  );
}

/* ── Local intents: no AI prompt spent ─────────────────────────────────── */

const TIMER_RE = /^(?:set |start )?(?:a )?(\d{1,3})\s*(?:-|\s)?(?:min(?:ute)?s?|m)\s*timer$|^timer\s*(?:for\s*)?(\d{1,3})\s*(?:min(?:ute)?s?|m)?$/i;

/** "20 min timer" starts a timer on the device instead of asking the AI. Returns true when handled. */
export function trySendLocal(text: string): boolean {
  const content = text.trim();
  const m = content.match(TIMER_RE);
  if (!m) return false;
  const minutes = parseInt(m[1] || m[2], 10);
  if (!(minutes > 0)) return false;
  addTimer({ label: `${minutes} min timer`, minutes, source: 'chat' });
  appendChat(
    { id: uid(), role: 'user', content },
    {
      id: uid(),
      role: 'ai',
      content: `⏱️ **${minutes} minute timer started.** It keeps running and rings even if you close the app.`,
      local: true,
    },
  );
  return true;
}

/* ── Sending ──────────────────────────────────────────────────────────── */

/**
 * Send a question. Returns false when nothing was sent (empty, already
 * waiting, or a guest out of free prompts — the sign-in sheet then opens).
 */
export async function sendChat(text: string): Promise<boolean> {
  const content = text.trim();
  if (!content || isBusy()) return false;
  if (!guestQuota.guard()) return false;

  const history: ChatTurn[] = readChat()
    .filter((m) => !m.error && !m.local)
    .slice(-HISTORY_TURNS)
    .map(({ role, content: c }) => ({ role, content: c }));
  const question = { who: owner(), id: uid() };

  appendChat({ id: question.id, role: 'user', content });
  setPending(question);
  try {
    const res = await chatApi.send(content, history);
    if (owner() !== question.who) return true;
    const left = guestQuota.record(res.quota);
    if (!isWaitingFor(question)) return true; // the chat was cleared meanwhile
    if (res.success === false) {
      appendChat({
        id: uid(),
        role: 'ai',
        content: res.message || 'The kitchen AI is busy right now. Give it a moment and try again.',
        error: true,
        retry: content,
      });
    } else {
      appendChat({
        id: uid(),
        role: 'ai',
        content: res.message || 'Hmm, I came up empty — try rephrasing?',
        ...(res.offTopic ? { offTopic: true } : {}),
      });
    }
    if (left === 0) appendChat({ id: uid(), role: 'ai', content: LAST_PROMPT_NOTICE, local: true });
  } catch (err) {
    if (owner() !== question.who) return true;
    const left = guestQuota.recordFailure(err);
    if (!isWaitingFor(question)) return true;
    if (err instanceof GuestLimitError) {
      // The sign-in sheet opens on its own (guest-quota listens for GUEST_LIMIT).
      appendChat({ id: uid(), role: 'ai', content: GUEST_LIMIT_REPLY, error: true, local: true });
    } else {
      const worthRetrying = err instanceof NetworkError || (err instanceof ApiError && (err.status >= 500 || err.status === 429));
      appendChat({
        id: uid(),
        role: 'ai',
        content: errorMessage(err, 'Something went wrong. Try again?'),
        error: true,
        ...(worthRetrying ? { retry: content } : {}),
      });
      if (left === 0) appendChat({ id: uid(), role: 'ai', content: LAST_PROMPT_NOTICE, local: true });
    }
  } finally {
    if (pending === question) setPending(null);
  }
  return true;
}

/** Send a failed question again: the failed exchange is replaced by the new attempt. */
export function retryChat(errorId: string): void {
  // Checked before the failed exchange is taken out, so the question isn't lost when it can't be sent.
  if (isBusy() || !guestQuota.guard()) return;
  const list = readChat();
  const i = list.findIndex((m) => m.id === errorId);
  const failed = list[i];
  if (!failed?.retry) return;
  const question = i > 0 && list[i - 1].role === 'user' && list[i - 1].content === failed.retry ? i - 1 : -1;
  writeChat(list.filter((_, j) => j !== i && j !== question));
  void sendChat(failed.retry);
}

export function clearChat(): void {
  writeChat([]);
}

/** Put a cleared conversation back (the "Undo" on "Started a new chat"), above anything sent since. */
export function restoreChat(messages: ChatMessage[]): void {
  writeChat([...messages, ...readChat()]);
}

/** The current transcript, outside React. */
export const getChatMessages = (): ChatMessage[] => readChat();
