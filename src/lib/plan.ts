import { addDays, daysInMonth } from './dates';
import { GOALS_FROM, isDate, list, noteOp, parseNote, text, type Json } from './notes';
import { readOccasions, type Occasion } from './occasions';
import { isPlant, type Plant } from './species';
import type { Day, Habit, TrackerData } from './types';

/* Goals, and what the sheet has no column for in a habit. They live in the notes of old days: see notes.ts. */
const LAST_DAY = '2000-01-01';
/** The first version kept everything together in this note. It is still read, but no longer written. */
export const OLD_PLAN_DATE = LAST_DAY;

/** What a goal is for. One with its own dates can be of any length. */
export const PERIODS = ['day', 'week', 'month', 'year', 'own'] as const;
export type Period = (typeof PERIODS)[number];

export interface Step {
  text: string;
  /** yyyy-mm-dd, once finished */
  done?: string;
  /** Days it was finished in earlier rounds of a goal that repeats, with a space between them. */
  was?: string;
}

export interface Goal {
  id: string;
  name: string;
  plant: Plant;
  reward: string;
  period: Period;
  /** Starts again when its day, week, month or year is over. */
  repeat: boolean;
  /** The dates, or those of the first round when it repeats. */
  start: string;
  end: string;
  /** Ids of the habits that water it. */
  habits: string[];
  /** One-time tasks. */
  steps: Step[];
}

export interface Plan {
  goals: Goal[];
  /** Habit id to times a month. Habits not listed are counted per week. */
  monthly: Record<string, number>;
  /** Habit id to the plant that was chosen for it. */
  plants: Record<string, Plant>;
}

/** What the screens work with: the tracker, with the goals and the plans for a date taken out of the log. */
export type View = TrackerData & { plan: Plan; occasions: Occasion[] };

type Row = { goal: Goal } | { removed: string } | { habit: string; monthly: number; plant?: Plant };

function readGoal(x: unknown): Goal | null {
  const g = (x ?? {}) as Json;
  if (!text(g.id) || !text(g.name) || !isDate(g.start) || !isDate(g.end)) return null;
  return {
    id: text(g.id), name: text(g.name), plant: isPlant(g.plant) ? g.plant : 'mango', reward: text(g.reward), start: g.start, end: g.end,
    period: PERIODS.find(p => p === g.period) ?? periodOfLength(g.start, g.end), repeat: g.repeat === true && g.period !== 'own',
    habits: list(g.habits).filter(h => typeof h === 'string'),
    steps: list(g.steps).flatMap(s => { const { text: t, done, was } = (s ?? {}) as Json; return text(t) ? [{ text: text(t), ...(isDate(done) ? { done } : {}), ...(text(was) ? { was: text(was) } : {}) }] : []; }),
  };
}
/** Goals made before they had a period, or on a device with an older version. */
function periodOfLength(start: string, end: string): Period {
  return end <= start ? 'day' : end <= addDays(start, 6) ? 'week' : end <= addDays(start, 30) ? 'month' : end >= addDays(start, 359) ? 'year' : 'own';
}
const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 31;

/** Reads the plan, skipping anything that does not make sense. */
export function readPlan(data: TrackerData): Plan {
  const goals = new Map<string, Goal>(), monthly: Record<string, number> = {}, plants: Record<string, Plant> = {};
  const old = parseNote(data.log[OLD_PLAN_DATE]?.note);
  for (const x of list(old.goals)) { const g = readGoal(x); if (g) goals.set(g.id, g); }
  for (const [id, n] of Object.entries(old.monthly ?? {})) if (isCount(n) && n) monthly[id] = n;

  for (const date in data.log) {
    if (date < GOALS_FROM || date >= LAST_DAY) continue;
    const row = parseNote(data.log[date]?.note), g = readGoal(row.goal);
    if (g) goals.set(g.id, g);
    if (text(row.removed)) goals.delete(text(row.removed));
    if (text(row.habit) && isCount(row.monthly)) {
      if (row.monthly) monthly[text(row.habit)] = row.monthly; else delete monthly[text(row.habit)];
      if (isPlant(row.plant)) plants[text(row.habit)] = row.plant;
    }
  }
  /* Ids start with the time they were made, so this is the order of planting. */
  return { goals: [...goals.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), monthly, plants };
}

export function viewOf(data: TrackerData, now: string): View {
  const plan = readPlan(data), habits = data.habits.map(h => ({ ...h, monthly: plan.monthly[h.id], plant: plan.plants[h.id] }));
  const log = Object.fromEntries(Object.entries(data.log).filter(([date]) => date > LAST_DAY));
  return { ...data, log: withMissed(habits, log, now), plan, occasions: readOccasions(data), habits };
}

/** An empty day of a daily habit is open until the day after. From this many days on it counts as not done. */
const CLOSES_AFTER = 2;
/** Days from here on can still be filled in without having been missed. */
export const openFrom = (h: Habit, now: string) => (isDaily(h) ? addDays(now, 1 - CLOSES_AFTER) : now);
export const isClosed = (h: Habit, date: string, now: string) => isDaily(h) && !!h.start && date >= h.start && date < openFrom(h, now);

/**
 * Adds the days that were left empty too long. They are not written to the sheet: so a mark from a phone that
 * was offline still counts, and another start date is right for the past as well.
 */
function withMissed(habits: Habit[], log: TrackerData['log'], now: string): TrackerData['log'] {
  const missed: Record<string, Day> = {};
  for (const h of habits) {
    if (h.archived || !isDaily(h) || !isDate(h.start)) continue;
    const open = openFrom(h, now);
    for (let d = h.start > LAST_DAY ? h.start : addDays(LAST_DAY, 1); d < open; d = addDays(d, 1)) {
      if (log[d]?.v[h.id]) continue;
      const day = (missed[d] ??= { v: {}, ...log[d] });
      day.missed = (day.missed ?? new Set()).add(h.id);
    }
  }
  return { ...log, ...missed };
}

const ownerOf = (row: Json) => readGoal(row.goal)?.id ?? (text(row.removed) || text(row.habit));
const save = (data: TrackerData, id: string, intro: string, row: Row) => noteOp(data, id, intro, row, GOALS_FROM, ownerOf);
export const goalOp = (data: TrackerData, goal: Goal) => save(data, goal.id, 'Goal', { goal });
export const removeGoalOp = (data: TrackerData, id: string) => save(data, id, 'Removed goal', { removed: id });
/** What the sheet has no column for. No times a month means it is counted per week. */
export const extrasOp = (data: TrackerData, habit: string, { monthly = 0, plant }: Pick<Habit, 'monthly' | 'plant'>) => save(data, habit, 'Habit', { habit, monthly, plant });

export const isDaily = (h: Habit) => !h.monthly && h.goal === 7;
/** How much of the habit is due on one day. */
export const duePerDay = (h: Habit, date: string) => (h.monthly ? h.monthly / daysInMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1) : h.goal / 7);
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
export const howOften = (h: Habit) => (h.monthly ? `${days(h.monthly)} a month` : h.goal === 7 ? 'Every day' : `${days(h.goal)} a week`);
