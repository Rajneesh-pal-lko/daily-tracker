import type { Habit, KeyColor, Kind, TrackerData } from './types';
import { GREY } from './constants';
import { addDays, monday, parse } from './dates';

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

/** A daily streak survives one missed day if the one before it was at least this many days earlier. */
const FORGIVE_EVERY = 7;

/**
 * A daily goal has a streak in days. A smaller goal has a streak in weeks that reached it.
 * Rest days never break a streak, one missed day a week is forgiven (but not counted),
 * and today or this week does not break it while still open.
 */
export function streak(h: Habit, log: Log, now: string): Streak {
  const first = firstDay(h, log, now);
  let run = 0, best = 0;

  if (h.goal === 7) {
    let sinceMiss = FORGIVE_EVERY;
    for (let d = first; d <= now; d = addDays(d, 1)) {
      const k = kindOf(h, log, d);
      sinceMiss++;
      if (isGood(k)) best = Math.max(best, ++run);
      else if (k === 'rest' || (d === now && !k)) continue;
      else if (run && sinceMiss >= FORGIVE_EVERY) sinceMiss = 0;
      else { run = 0; sinceMiss = FORGIVE_EVERY; }
    }
    return { run, best, unit: 'day', badges: [7, 21, 30, 66, 100, 365] };
  }

  for (let w = monday(first); w <= now; w = addDays(w, 7)) {
    const { done, rest } = week(h, log, w);
    if (rest === 7) continue;
    if (done >= Math.min(h.goal, 7 - rest)) best = Math.max(best, ++run);
    else if (addDays(w, 6) < now) run = 0;
  }
  return { run, best, unit: 'week', badges: [2, 4, 8, 12, 26, 52] };
}

/** Days done or partly done, and rest days, in the week of a date. */
export function week(h: Habit, log: Log, date: string) {
  const start = monday(date);
  let done = 0, rest = 0;
  for (let i = 0; i < 7; i++) {
    const k = kindOf(h, log, addDays(start, i));
    if (isGood(k)) done++;
    if (k === 'rest') rest++;
  }
  return { done, rest };
}

/**
 * How well one day went over all habits, 0 to 1. Null when nothing is marked.
 * Rest days, and blank days of habits that are not daily, are left out.
 */
export function dayShare(habits: Habit[], log: Log, date: string): number | null {
  let score = 0, count = 0, marked = false;
  for (const h of habits) {
    const k = kindOf(h, log, date);
    if (k) marked = true;
    if (k === 'rest' || (!k && (h.goal < 7 || date < h.start))) continue;
    count++;
    score += k === 'done' ? 1 : k === 'partly' ? 0.5 : 0;
  }
  if (!marked) return null;
  return count ? score / count : 1;
}

/** Average goal result of all habits between two dates. */
export function averageRate(habits: Habit[], log: Log, from: string, to: string, now: string): number | null {
  const rates = habits.map(h => rate(h, log, from, to, now)).filter(r => r !== null);
  return rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Fewer days or a smaller gap than this is a coincidence, not a pattern. */
const ENOUGH = 5, GAP = 0.05;

/** Patterns over the last days: the strongest and weakest weekday, and good moods against bad ones. */
export function patterns(habits: Habit[], log: Log, now: string, days = 90) {
  const byWeekday: number[][] = Array.from({ length: 7 }, () => []);
  const goodMood: number[] = [], badMood: number[] = [];
  for (let i = 1; i <= days; i++) {
    const d = addDays(now, -i), share = dayShare(habits, log, d);
    if (share === null) continue;
    byWeekday[parse(d).getDay()]!.push(share);
    const mood = log[d]?.mood;
    if (mood === 'Great' || mood === 'Good') goodMood.push(share);
    if (mood === 'Low' || mood === 'Rough') badMood.push(share);
  }
  const ranked = byWeekday.map((xs, day) => ({ day, xs })).filter(x => x.xs.length >= ENOUGH)
    .map(x => ({ day: x.day, share: mean(x.xs) })).sort((a, b) => b.share - a.share);
  const best = ranked[0], worst = ranked[ranked.length - 1];
  const enoughMoods = goodMood.length >= ENOUGH && badMood.length >= ENOUGH;
  const good = enoughMoods ? mean(goodMood) : 0, bad = enoughMoods ? mean(badMood) : 0;
  return {
    weekdays: ranked.length === 7 && best && worst && best.share - worst.share >= GAP ? { best, worst } : null,
    mood: Math.abs(good - bad) >= GAP ? { good, bad } : null,
  };
}
