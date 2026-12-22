import { addDays, addMonths, format, monday, monthDays } from './dates';
import type { Goal, Period, Step } from './plan';
import type { Size } from './species';

type Span = Pick<Goal, 'start' | 'end'>;

export const PERIOD_NAMES: Record<Period, string> = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly', own: 'My own dates' };
/** What grows for it: the longer it takes, the bigger. */
export const SIZE_OF: Record<Exclude<Period, 'own'>, Size> = { day: 'flower', week: 'bush', month: 'tree', year: 'giant' };

/** The day, week, month or year a date is in. */
export function spanOf(period: Exclude<Period, 'own'>, date: string): Span {
  if (period === 'day') return { start: date, end: date };
  if (period === 'week') return { start: monday(date), end: addDays(monday(date), 6) };
  if (period === 'month') return { start: `${date.slice(0, 7)}-01`, end: monthDays(date.slice(0, 7)).at(-1)! };
  return { start: `${date.slice(0, 4)}-01-01`, end: `${date.slice(0, 4)}-12-31` };
}

/** This one, which counts from today, and the next one. */
export function choices(period: Exclude<Period, 'own'>, now: string): (Span & { name: string })[] {
  const this_ = { ...spanOf(period, now), start: now }, next = spanOf(period, addDays(this_.end, 1));
  const name = (s: Span, words: [string, string], i: 0 | 1) => (period === 'month' ? format(s.start, { month: 'long' }) : period === 'year' ? s.start.slice(0, 4) : words[i]);
  const words: [string, string] = period === 'day' ? ['Today', 'Tomorrow'] : ['This week', 'Next week'];
  return [{ ...this_, name: name(this_, words, 0) }, { ...next, name: name(next, words, 1) }];
}

/** The better start for a new goal: the next month or year when this one is nearly over. */
export function firstChoice(period: Exclude<Period, 'own'>, now: string): Span {
  const [current, next] = choices(period, now), nearlyOver = { day: 0, week: 1, month: 7, year: 90 }[period];
  const { start, end } = period !== 'day' && addDays(now, nearlyOver) > current!.end ? next! : current!;
  return { start, end };
}

const doneDays = (s: Step) => [s.done, ...(s.was?.split(' ') ?? [])].filter(d => !!d) as string[];

/** The goal as it is in one round: with the dates of that round, and only the tasks finished in it. */
function inRound(goal: Goal, { start, end }: Span): Goal {
  return { ...goal, start, end, steps: goal.steps.map(s => { const done = doneDays(s).find(d => d >= start && d <= end); return { text: s.text, ...(done ? { done } : {}) }; }) };
}

/** Every round until now, the current one last. A goal that does not repeat has only one. */
export function rounds(goal: Goal, now: string): Goal[] {
  if (!goal.repeat || goal.period === 'own') return [goal];
  const list = [inRound(goal, goal)];
  for (let next = addDays(goal.end, 1); next <= now;) {
    const span = spanOf(goal.period, next);
    list.push(inRound(goal, span));
    next = addDays(span.end, 1);
  }
  return list;
}
export const current = (goal: Goal, now: string) => rounds(goal, now).at(-1)!;
/** Over, and not starting again. */
export const isOver = (goal: Goal, now: string) => !goal.repeat && goal.end < now;

/** The most days to remember of earlier rounds, so the note stays far below what a cell can hold. */
const REMEMBER = 300;

/** Finishes a task in the current round, or takes that back. */
export function tick(goal: Goal, index: number, now: string): Goal {
  const { start, end } = current(goal, now);
  return {
    ...goal, steps: goal.steps.map((s, i) => {
      if (i !== index) return s;
      const all = doneDays(s), before = goal.repeat ? all.filter(d => d < start || d > end) : [];
      const now_ = before.length < all.length || (!goal.repeat && all.length) ? undefined : now;
      const was = before.slice(0, REMEMBER).join(' ');
      return { text: s.text, ...(now_ ? { done: now_ } : {}), ...(was ? { was } : {}) };
    }),
  };
}

const short = (d: string, year = false) => format(d, { weekday: year ? undefined : 'short', day: 'numeric', month: 'short', year: year ? 'numeric' : undefined });

/** "This week, until Sun 27 Dec" */
export function when(goal: Goal, now: string): string {
  const r = current(goal, now), { period, start, end } = r;
  if (now < start) return period === 'day' ? `On ${short(start)}` : `From ${short(start)}`;
  if (now > end) return `Ended ${short(end, true)}`;
  if (period === 'day') return 'Today';
  const until = `until ${short(end, period === 'year' || period === 'own')}`;
  return period === 'own' ? `U${until.slice(1)}` : period === 'week' ? `This week, ${until}` : period === 'month' ? `${format(end, { month: 'long' })}, ${until}` : start.slice(0, 4) === end.slice(0, 4) ? `${end.slice(0, 4)}, ${until}` : `U${until.slice(1)}`;
}
export const EVERY: Record<Exclude<Period, 'own'>, string> = { day: 'every day', week: 'every week', month: 'every month', year: 'every year' };

/** Months from one yyyy-mm to another, for lists of past months. */
export const lastMonths = (now: string, count: number) => Array.from({ length: count }, (_, i) => addMonths(now.slice(0, 7), i - count + 1));
