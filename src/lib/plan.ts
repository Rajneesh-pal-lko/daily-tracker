import { addDays, daysInMonth } from './dates';
import { isPlant, type Plant } from './species';
import type { Habit, Op, TrackerData } from './types';

/*
 * Goals, and what the sheet has no column for in a habit, live in the log. Each is kept as a line of text in the
 * note of a day long before any habit, which every version of the sheet's script saves and returns.
 * So nobody has to change the script in their sheet, and nothing here is lost with an older one.
 *
 * Every goal has a day of its own. A device with an old copy can then only change the goal it edits,
 * and never writes over a goal that was added somewhere else in the meantime.
 */
const LAST_DAY = '2000-01-01';
const FIRST_DAY = '1980-01-01', DAYS = 7000;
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

/** What the screens work with: the tracker, with the plan taken out of the log. */
export type View = TrackerData & { plan: Plan };

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

type Row = { goal: Goal } | { removed: string } | { habit: string; monthly: number; plant?: Plant };

function parseNote(note = ''): Record<string, unknown> {
  try { return (JSON.parse(note.slice(note.indexOf('{'))) ?? {}) as Record<string, unknown>; } catch { return {}; }
}

function readGoal(x: unknown): Goal | null {
  const g = (x ?? {}) as Record<string, unknown>;
  if (!text(g.id) || !text(g.name) || !isDate(g.start) || !isDate(g.end)) return null;
  return {
    id: text(g.id), name: text(g.name), plant: isPlant(g.plant) ? g.plant : 'mango', reward: text(g.reward), start: g.start, end: g.end,
    period: PERIODS.find(p => p === g.period) ?? periodOfLength(g.start, g.end), repeat: g.repeat === true && g.period !== 'own',
    habits: list(g.habits).filter(h => typeof h === 'string'),
    steps: list(g.steps).flatMap(s => { const { text: t, done, was } = (s ?? {}) as Record<string, unknown>; return text(t) ? [{ text: text(t), ...(isDate(done) ? { done } : {}), ...(text(was) ? { was: text(was) } : {}) }] : []; }),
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
    if (date >= LAST_DAY) continue;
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

export function viewOf(data: TrackerData): View {
  const plan = readPlan(data);
  const log = Object.fromEntries(Object.entries(data.log).filter(([date]) => date > LAST_DAY));
  return { ...data, log, plan, habits: data.habits.map(h => ({ ...h, monthly: plan.monthly[h.id], plant: plan.plants[h.id] })) };
}

/** The day that holds something: worked out from its id, so every device finds the same one, or the next free day. */
function dayOf(data: TrackerData, id: string): string {
  let n = 7;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % DAYS;
  for (let date = addDays(FIRST_DAY, n); ; date = addDays(date, 1)) {
    const note = data.log[date]?.note;
    if (!note) return date;
    const row = parseNote(note), owner = readGoal(row.goal)?.id ?? (text(row.removed) || text(row.habit));
    if (!owner || owner === id) return date;
  }
}

const save = (data: TrackerData, id: string, intro: string, row: Row): Op => ({ t: 'day', date: dayOf(data, id), field: 'note', v: `${intro} (please change this on the website) ${JSON.stringify(row)}` });
export const goalOp = (data: TrackerData, goal: Goal) => save(data, goal.id, 'Goal', { goal });
export const removeGoalOp = (data: TrackerData, id: string) => save(data, id, 'Removed goal', { removed: id });
/** What the sheet has no column for. No times a month means it is counted per week. */
export const extrasOp = (data: TrackerData, habit: string, { monthly = 0, plant }: Pick<Habit, 'monthly' | 'plant'>) => save(data, habit, 'Habit', { habit, monthly, plant });

export const isDaily = (h: Habit) => !h.monthly && h.goal === 7;
/** How much of the habit is due on one day. */
export const duePerDay = (h: Habit, date: string) => (h.monthly ? h.monthly / daysInMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1) : h.goal / 7);
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
export const howOften = (h: Habit) => (h.monthly ? `${days(h.monthly)} a month` : h.goal === 7 ? 'Every day' : `${days(h.goal)} a week`);
