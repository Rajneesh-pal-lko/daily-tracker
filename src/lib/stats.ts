import type { Habit, KeyColor, Kind, TrackerData } from './types';
import { GREY } from './constants';
import { addDays, monday } from './dates';

type Log = TrackerData['log'];

const isGood = (k: Kind | null) => k === 'done' || k === 'partly';

/** The colour marked for a habit on a day. A label missing from the colour key shows grey and is not counted. */
export function mark(h: Habit, log: Log, date: string): KeyColor | null {
  const v = log[date]?.v[h.id];
  if (!v) return null;
  return h.key.find(k => k.label.toLowerCase() === v.toLowerCase()) ?? { label: v, color: GREY, kind: 'rest' };
}

const kindOf = (h: Habit, log: Log, date: string) => mark(h, log, date)?.kind ?? null;

export const countsAsDone = (k: KeyColor | null) => isGood(k?.kind ?? null);

/** The start date, or the first marked day if that is earlier. */
export function firstDay(h: Habit, log: Log, now: string): string {
  let first = h.start || now;
  for (const d in log) if (d < first && log[d]?.v[h.id]) first = d;
  return first;
}

/** Share of the plan that was done, 0 to 1. Today counts only once it is marked. Null when there is nothing to count. */
export function rate(h: Habit, log: Log, from: string, to: string, now: string): number | null {
  const first = firstDay(h, log, now);
  let start = from < first ? first : from;
  let end = to > now ? now : to;
  if (end === now && !kindOf(h, log, now)) end = addDays(now, -1);
  let days = 0, score = 0;
  for (; start <= end; start = addDays(start, 1)) {
    const k = kindOf(h, log, start);
    if (k === 'rest') continue;
    days++;
    score += k === 'done' ? 1 : k === 'partly' ? 0.5 : 0;
  }
  return days ? Math.min(1, score / ((days * h.goal) / 7)) : null;
}

export interface Streak { run: number; best: number; unit: 'day' | 'week'; badges: number[] }

/**
 * A daily goal has a streak in days. A smaller goal has a streak in weeks that reached it.
 * Rest days never break a streak, and today or this week does not break it while still open.
 */
export function streak(h: Habit, log: Log, now: string): Streak {
  const first = firstDay(h, log, now);
  let run = 0, best = 0;

  if (h.goal === 7) {
    for (let d = first; d <= now; d = addDays(d, 1)) {
      const k = kindOf(h, log, d);
      if (isGood(k)) best = Math.max(best, ++run);
      else if (k !== 'rest' && !(d === now && !k)) run = 0;
    }
    return { run, best, unit: 'day', badges: [7, 21, 30, 66, 100, 365] };
  }

  for (let w = monday(first); w <= now; w = addDays(w, 7)) {
    let done = 0, rest = 0;
    for (let i = 0; i < 7; i++) {
      const k = kindOf(h, log, addDays(w, i));
      if (isGood(k)) done++;
      if (k === 'rest') rest++;
    }
    if (rest === 7) continue;
    if (done >= Math.min(h.goal, 7 - rest)) best = Math.max(best, ++run);
    else if (addDays(w, 6) < now) run = 0;
  }
  return { run, best, unit: 'week', badges: [2, 4, 8, 12, 26, 52] };
}
