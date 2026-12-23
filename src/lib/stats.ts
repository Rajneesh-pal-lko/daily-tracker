import type { Habit, KeyColor, Kind, TrackerData } from './types';
import { GREY } from './constants';
import { addDays, addMonths, monday, monthDays, parse } from './dates';
import { duePerDay, isDaily, openFrom } from './plan';

type Log = TrackerData['log'];

const isGood = (k: Kind | null) => k === 'done' || k === 'partly';

/** The colour of a habit on a day, and whether it became that by being left empty. */
export type Marked = KeyColor & { auto?: boolean };

/** What a missed day looks like: the colour the person chose for it, if there is one. */
export const missedColor = (key: KeyColor[]): KeyColor => key.find(k => k.kind === 'missed') ?? { label: 'Not done', color: GREY, kind: 'missed' };

/** The colour marked for a habit on a day. A label missing from the colour key shows grey and is not counted. */
export function mark(h: Habit, log: Log, date: string): Marked | null {
  const v = log[date]?.v[h.id];
  if (!v) return log[date]?.missed?.has(h.id) ? { ...missedColor(h.key), auto: true } : null;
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
 * and a day or week that is still open does not break it.
 */
export function streak(h: Habit, log: Log, now: string): Streak {
  const first = firstDay(h, log, now);
  let run = 0, best = 0;

  if (isDaily(h)) {
    const open = openFrom(h, now);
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

  if (h.monthly) {
    for (let m = first.slice(0, 7); m <= now.slice(0, 7); m = addMonths(m, 1)) {
      const { done, rest } = count(h, log, monthDays(m)), open = monthDays(m).length - rest;
      if (!open) continue;
      if (done >= Math.min(h.monthly, open)) best = Math.max(best, ++run);
      else if (m < now.slice(0, 7)) run = 0;
    }
    return { run, best, unit: 'month', badges: [1, 2, 3, 6, 9, 12] };
  }

  for (let w = monday(first); w <= now; w = addDays(w, 7)) {
    const { done, rest } = week(h, log, w);
    if (rest === 7) continue;
    if (done >= Math.min(h.goal, 7 - rest)) best = Math.max(best, ++run);
    else if (addDays(w, 6) < now) run = 0;
  }
  return { run, best, unit: 'week', badges: [2, 4, 8, 12, 26, 52] };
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
export const week = (h: Habit, log: Log, date: string) => count(h, log, Array.from({ length: 7 }, (_, i) => addDays(monday(date), i)));

/** For a habit that is not daily: "2 of 3 this week". Empty for a daily one. */
export function soFar(h: Habit, log: Log, date: string): string {
  if (isDaily(h)) return '';
  return h.monthly ? `${count(h, log, monthDays(date.slice(0, 7))).done} of ${h.monthly} this month` : `${week(h, log, date).done} of ${h.goal} this week`;
}

/** Whether anything was coloured in by hand on a day. */
export const isColoured = (habits: Habit[], log: Log, date: string) => habits.some(h => log[date]?.v[h.id]);

/**
 * How well one day went over all habits, 0 to 1. Null when there is nothing to show for it.
 * Rest days, and blank days of habits that are not daily, are left out.
 */
export function dayShare(habits: Habit[], log: Log, date: string): number | null {
  let score = 0, count = 0, marked = false;
  for (const h of habits) {
    const k = kindOf(h, log, date);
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
