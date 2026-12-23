import { addDays, format } from './dates';
import { duePerDay, isDaily, type Goal } from './plan';
import { rounds } from './rounds';
import { mark } from './stats';
import type { Habit, TrackerData } from './types';

/** A finished one-time task waters the plant as much as this many habit days. */
export const STEP_WATER = 3;
/** One day off in seven is part of the plan for a daily habit, so a missed day never puts the finish date out of reach. */
const EASE = 6 / 7;
/** A plant looks thirsty after this many dry days, or later when its habits are not daily. It never dies. */
const THIRSTY_AFTER = 3;

export interface Growth {
  /** Waterings so far, and how many the goal takes in all. */
  water: number;
  total: number;
  /** 0 to 1 */
  grown: number;
  /** Share that would be done by today when following the plan. */
  planned: number;
  thirsty: boolean;
  /** Days since the last watering, or null when there was none. */
  dry: number | null;
  /** Share grown at the end of each day from the start until today. */
  line: number[];
  /** The most waterings its habits can give in a week. */
  weekly: number;
  /** Days from start to end. */
  span: number;
}

/**
 * Worked out from the log every time and never stored, so undoing a mark
 * or filling in an old day always gives the right plant.
 */
export function growth(goal: Goal, habits: Habit[], log: TrackerData['log'], now: string): Growth {
  const linked = habits.filter(h => goal.habits.includes(h.id));
  /* On a goal for one day everything counts once. Tasks count for more only next to many habit days. */
  const oneDay = goal.start === goal.end, ease = goal.end >= addDays(goal.start, 6) ? EASE : 1, perStep = !linked.length || goal.end < addDays(goal.start, 7) ? 1 : STEP_WATER;
  let water = 0, due = 0, dueByNow = 0, last = '', span = 0;
  const totals: number[] = [];

  for (let d = goal.start; d <= goal.end || d <= now; d = addDays(d, 1)) {
    if (d <= goal.end) {
      span++;
      for (const h of linked) if (d >= h.start) due += oneDay ? 1 : duePerDay(h, d) * (isDaily(h) ? ease : 1);
      if (d < now) dueByNow = due;
    }
    if (d > now) continue;
    let today = goal.steps.filter(s => s.done === d || (d === goal.start && s.done && s.done < d)).length * perStep;
    for (const h of linked) { const k = mark(h, log, d)?.kind; today += k === 'done' ? 1 : k === 'partly' ? 0.5 : 0; }
    if (today) last = d;
    totals.push(water += today);
  }

  const total = (linked.length ? Math.max(1, Math.round(due)) : 0) + goal.steps.length * perStep;
  const share = (n: number) => (total ? Math.min(1, n / total) : 0);
  let dry: number | null = null;
  if (last) { dry = 0; for (let d = last; d < now; d = addDays(d, 1)) dry++; }
  const perWeek = linked.reduce((sum, h) => sum + duePerDay(h, now) * 7, 0);
  const patience = Math.max(THIRSTY_AFTER, Math.ceil(14 / perWeek));
  /* Finished tasks have no date to be done by, so only the habits count towards the plan. */
  const planned = due ? dueByNow / due : 0;
  return { water, total, grown: share(water), planned, dry, span, weekly: linked.length * 7, line: totals.map(share), thirsty: share(water) < 1 && linked.length > 0 && (dry ?? totals.length) > patience };
}

/** The words for where a goal stands. */
export function standing(goal: Goal, g: Growth, now: string): string {
  if (g.grown >= 1) return goal.period === 'day' && now === goal.start ? 'Done for today.' : goal.repeat ? `Reached this ${goal.period}.` : 'Fully grown. You did it.';
  if (!g.total) return 'Link a habit or add a task to water it.';
  if (now < goal.start) return 'Planted, and waiting for its first day.';
  if (now > goal.end) return 'The date has passed. It stays in your garden as it grew, or you can give it a later date.';
  const more = Math.ceil(g.total - g.water);
  if (goal.period === 'day') return `${more} to go today.`;
  if (goal.period === 'week') return `${more} to go by ${format(goal.end, { weekday: 'long' })}.`;
  if (g.grown >= g.planned - 0.02) return 'On track.';
  let left = 0;
  for (let d = now; d <= goal.end; d = addDays(d, 1)) left++;
  const need = Math.ceil(((g.total - g.water) / left) * 7);
  return need <= g.weekly ? `A little behind. About ${need} waterings a week gets you there.` : 'Behind the plan. Every watering still counts, and you can give it a later date.';
}

export interface Rounds { now: Growth; goal: Goal; /** How far each earlier round got, oldest first. */ earlier: number[]; reached: number }

/** A goal in its current round, and what became of the ones before. */
export function allRounds(goal: Goal, habits: Habit[], log: TrackerData['log'], now: string): Rounds {
  const list = rounds(goal, now), last = list.at(-1)!, earlier = list.slice(0, -1).map(r => growth(r, habits, log, r.end).grown);
  return { goal: last, now: growth(last, habits, log, now), earlier, reached: earlier.filter(g => g >= 1).length };
}
