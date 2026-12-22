import { daysInMonth } from './dates';
import type { Habit, Op, TrackerData } from './types';

/*
 * Goals, and habits counted per month, have no column in the sheet. They are kept as one line of text
 * in the note of a day long before any habit, which every version of the sheet's script saves and returns.
 * So nobody has to change the script in their sheet, and nothing here is lost with an older one.
 */
export const PLAN_DATE = '2000-01-01';
const INTRO = 'Goals and monthly habits. Please change these on the website. ';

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

/** Reads the plan, skipping anything that does not make sense. */
export function readPlan(data: TrackerData): Plan {
  const note = data.log[PLAN_DATE]?.note ?? '';
  let raw: { goals?: unknown; monthly?: unknown } = {};
  try { raw = JSON.parse(note.slice(note.indexOf('{'))) ?? {}; } catch { /* nothing saved yet */ }
  const goals = list(raw.goals).flatMap(x => {
    const g = (x ?? {}) as Record<string, unknown>;
    if (!text(g.id) || !text(g.name) || !isDate(g.start) || !isDate(g.end)) return [];
    return [{
      id: text(g.id), name: text(g.name), plant: PLANTS.find(p => p === g.plant) ?? 'mango', reward: text(g.reward), start: g.start, end: g.end,
      habits: list(g.habits).filter(h => typeof h === 'string'),
      steps: list(g.steps).flatMap(s => { const { text: t, done } = (s ?? {}) as Record<string, unknown>; return text(t) ? [{ text: text(t), ...(isDate(done) ? { done } : {}) }] : []; }),
    }];
  });
  const monthly = Object.fromEntries(Object.entries(raw.monthly ?? {}).filter((e): e is [string, number] => Number.isInteger(e[1]) && e[1] >= 1 && e[1] <= 31));
  return { goals, monthly };
}

export function viewOf(data: TrackerData): View {
  const plan = readPlan(data);
  const log = { ...data.log };
  delete log[PLAN_DATE];
  return { ...data, log, plan, habits: data.habits.map(h => ({ ...h, monthly: plan.monthly[h.id] })) };
}

export const planOp = (plan: Plan): Op => ({ t: 'day', date: PLAN_DATE, field: 'note', v: INTRO + JSON.stringify(plan) });

export const isDaily = (h: Habit) => !h.monthly && h.goal === 7;
/** How much of the habit is due on one day. */
export const duePerDay = (h: Habit, date: string) => (h.monthly ? h.monthly / daysInMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1) : h.goal / 7);
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
export const howOften = (h: Habit) => (h.monthly ? `${days(h.monthly)} a month` : h.goal === 7 ? 'Every day' : `${days(h.goal)} a week`);
