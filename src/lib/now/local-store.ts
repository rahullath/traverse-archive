// Device-local storage for the parts of the now engine that are the user's
// alone: their weekly intentions, today's state tap, and an intention they
// chose for today. Nothing here is sent to the server. Server sync can come
// later, opt-in, if people want it across devices.

import type { EnergyState, Intention } from './types';

export type StoredIntention = Omit<Intention, 'doneThisWeek'>;

interface IntentionsDoc {
  v: 1;
  items: StoredIntention[];
  week: string;
  done: Record<string, number>;
}

interface TodayDoc {
  v: 1;
  date: string;
  state?: EnergyState;
  chosen?: { intentionId: string; start: string };
  /** Routine steps marked on a day with no plan. */
  done?: string[];
  skipped?: string[];
}

const INTENTIONS_KEY = 'traverse.intentions';
const TODAY_KEY = 'traverse.today';

/** Monday-based week key, local time: e.g. "2026-03-09". */
export function weekKey(d: Date): string {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return dayKey(m);
}

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or disabled: the app still works, it just forgets */
  }
}

function intentionsDoc(now: Date): IntentionsDoc {
  const doc = read<IntentionsDoc>(INTENTIONS_KEY);
  const week = weekKey(now);
  if (!doc || doc.v !== 1) return { v: 1, items: [], week, done: {} };
  // A new week starts fresh: counts reset, intentions stay.
  return doc.week === week ? doc : { ...doc, week, done: {} };
}

export function loadIntentions(now = new Date()): Intention[] {
  const doc = intentionsDoc(now);
  return doc.items.map(i => ({ ...i, doneThisWeek: doc.done[i.id] ?? 0 }));
}

export function saveIntention(item: StoredIntention, now = new Date()) {
  const doc = intentionsDoc(now);
  const items = doc.items.some(i => i.id === item.id)
    ? doc.items.map(i => (i.id === item.id ? item : i))
    : [...doc.items, item];
  write(INTENTIONS_KEY, { ...doc, items });
}

export function removeIntention(id: string, now = new Date()) {
  const doc = intentionsDoc(now);
  const { [id]: _, ...done } = doc.done;
  write(INTENTIONS_KEY, { ...doc, items: doc.items.filter(i => i.id !== id), done });
}

export function markIntentionDone(id: string, now = new Date()) {
  const doc = intentionsDoc(now);
  write(INTENTIONS_KEY, { ...doc, done: { ...doc.done, [id]: (doc.done[id] ?? 0) + 1 } });
}

function todayDoc(now: Date): TodayDoc {
  const doc = read<TodayDoc>(TODAY_KEY);
  const date = dayKey(now);
  // Yesterday's state and choice are forgotten, by design.
  return doc && doc.v === 1 && doc.date === date ? doc : { v: 1, date };
}

export function loadToday(now = new Date()): {
  state?: EnergyState;
  chosen?: { intentionId: string; start: Date };
  done: string[];
  skipped: string[];
} {
  const doc = todayDoc(now);
  return {
    done: doc.done ?? [],
    skipped: doc.skipped ?? [],
    state: doc.state,
    chosen: doc.chosen ? { intentionId: doc.chosen.intentionId, start: new Date(doc.chosen.start) } : undefined,
  };
}

export function saveTodayState(state: EnergyState | undefined, now = new Date()) {
  write(TODAY_KEY, { ...todayDoc(now), state });
}

export function chooseIntention(intentionId: string | null, start: Date | null, now = new Date()) {
  const doc = todayDoc(now);
  write(TODAY_KEY, {
    ...doc,
    chosen: intentionId && start ? { intentionId, start: start.toISOString() } : undefined,
  });
}

/** Mark a routine step done or skipped for today (no-plan days only). */
export function markTodayStep(stepId: string, status: 'done' | 'skipped', now = new Date()) {
  const doc = todayDoc(now);
  const key = status === 'done' ? 'done' : 'skipped';
  write(TODAY_KEY, { ...doc, [key]: [...new Set([...(doc[key] ?? []), stepId])] });
}
