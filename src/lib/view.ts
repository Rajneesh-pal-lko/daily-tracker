import { addDays } from './dates';
import { isDate } from './notes';
import { readOccasions } from './occasions';
import { readPads } from './pads';
import { isDaily, openDay, readPlan, realDays, withPlan, type View } from './plan';
import { isMissed, periodOf } from './stats';
import type { Day, Habit, TrackerData } from './types';
import { readWishes, tasksOf, type Wish } from './wishes';

/** The tracker as the screens see it on a day. */
export function viewOf(data: TrackerData, now: string): View {
  const plan = readPlan(data), habits = withPlan(data.habits, plan);
  const plans = readOccasions(data), there = new Set([...plan.goals, ...habits.filter(h => !h.archived), ...plans].map(x => x.id));
  const wishes = readWishes(data).map(w => (w.grew && !there.has(w.grew.id) ? backOnList(w) : w));
  return { ...data, log: withMissed(habits, realDays(data.log), now), plan, occasions: [...plans, ...tasksOf(wishes)], wishes, pads: readPads(data), habits };
}

/** When the goal, habit or plan it became is gone, it is something for later again. */
function backOnList(w: Wish): Wish {
  const wish = { ...w };
  delete wish.grew;
  return wish;
}

/** Far enough back for any habit, and it keeps a start date with a typing mistake from taking forever. */
const EARLIEST = '2001-01-01';

/**
 * Adds what was left undone too long: each empty day of a daily habit, and for any other habit one mark for a week
 * or month that stayed below its number, on its last empty day. A first week or month that the start date cut short
 * is not judged. None of this is written to the sheet: so a mark from a phone that was offline still counts, and
 * another start date is right for the past as well.
 */
function withMissed(habits: Habit[], log: TrackerData['log'], now: string): TrackerData['log'] {
  const missed: Record<string, Day> = {}, open = openDay(now);
  const add = (h: Habit, date: string, what: 'day' | 'week' | 'month') => {
    const day = (missed[date] ??= { v: {}, ...log[date] });
    day.missed = (day.missed ?? new Map()).set(h.id, what);
  };
  for (const h of habits) {
    if (h.archived || !isDate(h.start)) continue;
    const start = h.start > EARLIEST ? h.start : EARLIEST;
    if (isDaily(h)) {
      for (let d = start; d < open; d = addDays(d, 1)) if (!log[d]?.v[h.id]) add(h, d, 'day');
      continue;
    }
    for (let days = periodOf(h, start); days.at(-1)! < open; days = periodOf(h, addDays(days.at(-1)!, 1))) {
      const last = days.findLast(d => !log[d]?.v[h.id]);
      if (last && isMissed(h, log, days, now)) add(h, last, h.monthly ? 'month' : 'week');
    }
  }
  return { ...log, ...missed };
}
