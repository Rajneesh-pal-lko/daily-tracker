import type { Habit, KeyColor, Kind, TrackerData } from './types';
import { GREY } from './constants';
import { addDays, monday, monthDays, parse } from './dates';
import { duePerDay, isDaily, openDay, openFrom } from './plan';

type Log = TrackerData['log'];

const isGood = (k: Kind | null) => k === 'done' || k === 'partly';

/** The colour of a habit on a day. When nobody marked it: what was left undone, the day or its whole week or month. */
export type Marked = KeyColor & { auto?: 'day' | 'week' | 'month' };

/** What a missed day looks like: the colour the person chose for it, if there is one. */
export const missedColor = (key: KeyColor[]): KeyColor => key.find(k => k.kind === 'missed') ?? { label: 'Not done', color: GREY, kind: 'missed' };

/** The colour marked for a habit on a day. A label missing from the colour key shows grey and is not counted. */
export function mark(h: Habit, log: Log, date: string): Marked | null {
  const v = log[date]?.v[h.id], auto = log[date]?.missed?.get(h.id);
  if (!v) return auto ? { ...missedColor(h.key), auto } : null;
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

/** Share of the plan that was done, 0 to 1. A day that is still open counts only once it is marked. Null when there is nothing to count. */
export function rate(h: Habit, log: Log, from: string, to: string, now: string): number | null {
  const first = firstDay(h, log, now);
  let start = from < first ? first : from;
  const end = to > now ? now : to, open = openFrom(h, now);
  let days = 0, due = 0, score = 0;
  for (; start <= end; start = addDays(start, 1)) {
    const k = kindOf(h, log, start);
    if (k === 'rest' || (!k && (start >= open || start < h.start))) continue;
    days++;
    due += duePerDay(h, start);
    score += k === 'done' ? 1 : k === 'partly' ? 0.5 : 0;
  }
  return days ? Math.min(1, score / due) : null;
}

export interface Streak { run: number; best: number; unit: 'day' | 'week' | 'month'; badges: number[] }

/** A daily streak survives one missed day if the one before it was at least this many days earlier. */
const FORGIVE_EVERY = 7;

/**
 * A daily habit has a streak in days. Any other has a streak in weeks or months that reached its number.
 * Rest days never break a streak, one missed day a week is forgiven (but not counted),
 * and a day, week or month that is still open does not break it.
 */
export function streak(h: Habit, log: Log, now: string): Streak {
  const first = firstDay(h, log, now), open = openDay(now);
  let run = 0, best = 0;

  if (isDaily(h)) {
    let sinceMiss = FORGIVE_EVERY;
    for (let d = first; d <= now; d = addDays(d, 1)) {
      const k = kindOf(h, log, d);
      sinceMiss++;
      if (isGood(k)) best = Math.max(best, ++run);
      else if (k === 'rest' || (!k && d >= open)) continue;
      else if (run && sinceMiss >= FORGIVE_EVERY) sinceMiss = 0;
      else { run = 0; sinceMiss = FORGIVE_EVERY; }
    }
    return { run, best, unit: 'day', badges: [7, 21, 30, 66, 100, 365] };
  }

  for (let days = periodOf(h, first); days[0]! <= now; days = periodOf(h, addDays(days.at(-1)!, 1))) {
    const { reached, rested } = standingOf(h, log, days);
    if (rested) continue;
    if (reached) best = Math.max(best, ++run);
    else if (days.at(-1)! < open) run = 0;
  }
  return h.monthly ? { run, best, unit: 'month', badges: [1, 2, 3, 6, 9, 12] } : { run, best, unit: 'week', badges: [2, 4, 8, 12, 26, 52] };
}

/** The days of the week or month a date is in, for a habit that is not daily. */
export const periodOf = (h: Habit, date: string): string[] => (h.monthly ? monthDays(date.slice(0, 7)) : Array.from({ length: 7 }, (_, i) => addDays(monday(date), i)));

/** Whether a week or month got to its number. Rest days make the number smaller when there are not enough days left. */
export function standingOf(h: Habit, log: Log, days: string[]) {
  const { done, rest } = count(h, log, days);
  return { done, rested: rest === days.length, reached: done >= Math.min(h.monthly ?? h.goal, days.length - rest) };
}

/** Days done or partly done, and rest days, among some dates. */
function count(h: Habit, log: Log, dates: string[]) {
  let done = 0, rest = 0;
  for (const d of dates) {
    const k = kindOf(h, log, d);
    if (isGood(k)) done++;
    if (k === 'rest') rest++;
  }
  return { done, rest };
}
export const timesDone = (h: Habit, log: Log, dates: string[]) => count(h, log, dates).done;

/** For a habit that is not daily: "2 of 3 this week". Empty for a daily one. */
export function soFar(h: Habit, log: Log, date: string): string {
  if (isDaily(h)) return '';
  const { done } = count(h, log, periodOf(h, date));
  return h.monthly ? `${done} of ${h.monthly} this month` : `${done} of ${h.goal} this week`;
}

/** Whether a week or month is over for good and stayed below its number. A first one that the start date cut short is not judged. */
export const isMissed = (h: Habit, log: Log, days: string[], now: string) => !isDaily(h) && !!h.start && days[0]! >= h.start && days.at(-1)! < openDay(now) && !standingOf(h, log, days).reached;

/** Whether anything was coloured in by hand on a day. */
export const isColoured = (habits: Habit[], log: Log, date: string) => habits.some(h => log[date]?.v[h.id]);

/**
 * How well one day went over all habits, 0 to 1. Null when there is nothing to show for it.
 * Rest days, and blank days of habits that are not daily, are left out.
 */
export function dayShare(habits: Habit[], log: Log, date: string): number | null {
  let score = 0, count = 0, marked = false;
  for (const h of habits) {
    /* A missed week or month says nothing about the day its mark is on. */
    const m = mark(h, log, date), k = m && (!m.auto || m.auto === 'day') ? m.kind : null;
    if (k) marked = true;
    if (k === 'rest' || (!k && (!isDaily(h) || date < h.start))) continue;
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

/** Patterns over the last days: how each weekday goes, and good moods against bad ones. */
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
  const weekdays = byWeekday.map((xs, day) => ({ day, share: xs.length ? mean(xs) : 0 }));
  const enoughMoods = goodMood.length >= ENOUGH && badMood.length >= ENOUGH;
  const good = enoughMoods ? mean(goodMood) : 0, bad = enoughMoods ? mean(badMood) : 0;
  return {
    /* Sunday first, like getDay(). */
    weekdays: byWeekday.every(xs => xs.length >= ENOUGH) ? weekdays : null,
    mood: Math.abs(good - bad) >= GAP ? { good, bad } : null,
  };
}
