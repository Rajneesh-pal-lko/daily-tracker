import { addDays, daysInMonth } from './dates';
import type { Habit, Op, TrackerData } from './types';

/*
 * Goals, and habits counted per month, have no column in the sheet. Each is kept as a line of text in the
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

export const PLANTS = ['mango', 'blossom', 'sunflower', 'pine'] as const;
export type Plant = (typeof PLANTS)[number];

export interface Step { text: string; /** yyyy-mm-dd, once finished */ done?: string }

export interface Goal {
  id: string;
  name: string;
  plant: Plant;
  reward: string;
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
}

/** What the screens work with: the tracker, with the plan taken out of the log. */
export type View = TrackerData & { plan: Plan };

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

type Row = { goal: Goal } | { removed: string } | { habit: string; monthly: number };

function parseNote(note = ''): Record<string, unknown> {
  try { return (JSON.parse(note.slice(note.indexOf('{'))) ?? {}) as Record<string, unknown>; } catch { return {}; }
}

function readGoal(x: unknown): Goal | null {
  const g = (x ?? {}) as Record<string, unknown>;
  if (!text(g.id) || !text(g.name) || !isDate(g.start) || !isDate(g.end)) return null;
  return {
    id: text(g.id), name: text(g.name), plant: PLANTS.find(p => p === g.plant) ?? 'mango', reward: text(g.reward), start: g.start, end: g.end,
    habits: list(g.habits).filter(h => typeof h === 'string'),
    steps: list(g.steps).flatMap(s => { const { text: t, done } = (s ?? {}) as Record<string, unknown>; return text(t) ? [{ text: text(t), ...(isDate(done) ? { done } : {}) }] : []; }),
  };
}
const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 31;

/** Reads the plan, skipping anything that does not make sense. */
export function readPlan(data: TrackerData): Plan {
  const goals = new Map<string, Goal>(), monthly: Record<string, number> = {};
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
    }
  }
  /* Ids start with the time they were made, so this is the order of planting. */
  return { goals: [...goals.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), monthly };
}

export function viewOf(data: TrackerData): View {
  const plan = readPlan(data);
  const log = Object.fromEntries(Object.entries(data.log).filter(([date]) => date > LAST_DAY));
  return { ...data, log, plan, habits: data.habits.map(h => ({ ...h, monthly: plan.monthly[h.id] })) };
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
/** 0 means the habit is no longer counted per month. */
export const monthlyOp = (data: TrackerData, habit: string, monthly: number) => save(data, habit, 'Monthly habit', { habit, monthly });

export const isDaily = (h: Habit) => !h.monthly && h.goal === 7;
/** How much of the habit is due on one day. */
export const duePerDay = (h: Habit, date: string) => (h.monthly ? h.monthly / daysInMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1) : h.goal / 7);
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
export const howOften = (h: Habit) => (h.monthly ? `${days(h.monthly)} a month` : h.goal === 7 ? 'Every day' : `${days(h.goal)} a week`);
