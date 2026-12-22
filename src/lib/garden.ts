import { addDays } from './dates';
import { allRounds } from './growth';
import { isDaily, type Goal, type View } from './plan';
import { isOver } from './rounds';
import { SPECIES, numberOf, ofSize, type Plant, type Size } from './species';
import { countsAsDone, firstDay, mark } from './stats';
import type { Habit, TrackerData } from './types';

/*
 * How the plants of a habit grow with every day it is done. Counted in "days of keeping it up", so three
 * times a week for a week is worth as much as every day for a week. A new plant joins the first at each
 * of the marks in `from`, and is fully grown `takes` days later. Nothing ever shrinks.
 */
const PLAN: Record<Exclude<Size, 'giant'>, { from: number[]; takes: number }> = {
  flower: { from: [0, 7, 21, 30, 66, 100, 150, 220, 300], takes: 21 },
  bush: { from: [0, 66, 180], takes: 66 },
  tree: { from: [0, 180, 300], takes: 120 },
};
/** A plant looks thirsty after this many days of its rhythm with nothing done. */
const THIRSTY_AFTER = 3;

export const sizeOf = (h: Habit): Exclude<Size, 'giant'> => (isDaily(h) ? 'flower' : h.monthly ? 'tree' : 'bush');
const perDay = (h: Habit) => (h.monthly ? h.monthly / 30 : h.goal / 7);

export interface HabitGrowth { /** Times done, half for partly. */ times: number; grown: number[]; /** Times until one more plant joins, or 0 when there is no more room. */ next: number; thirsty: boolean }

export function habitGrowth(h: Habit, log: TrackerData['log'], now: string): HabitGrowth {
  let times = 0, last = '';
  for (const d in log) {
    if (d > now) continue;
    const k = mark(h, log, d);
    if (!countsAsDone(k)) continue;
    times += k?.kind === 'done' ? 1 : 0.5;
    if (d > last) last = d;
  }
  const { from, takes } = PLAN[sizeOf(h)], days = times / perDay(h);
  const grown = times ? from.filter(f => f === 0 || days >= f).map(f => Math.min(1, Math.max(0.03, (days - f) / takes) ** 0.7)) : [0];
  const coming = from.find(f => f > days);
  const patience = Math.max(THIRSTY_AFTER, Math.ceil(2 / perDay(h)));
  return { times, grown, next: coming && times ? Math.max(1, Math.ceil(coming * perDay(h) - times)) : 0, thirsty: !!last && last < addDays(now, -patience) };
}

/** The plant of each habit: the one that was chosen, or one that no other habit has yet. */
export function plantsOf(habits: Habit[]): Map<string, Plant> {
  const plants = new Map<string, Plant>(), used = new Set<Plant>();
  for (const h of habits) if (h.plant && SPECIES[h.plant].size === sizeOf(h)) { plants.set(h.id, h.plant); used.add(h.plant); }
  for (const h of [...habits].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (plants.has(h.id)) continue;
    const kinds = ofSize(sizeOf(h)), start = numberOf(h.id) % kinds.length, inTurn = kinds.map((_, i) => kinds[(start + i) % kinds.length]!);
    const plant = inTurn.find(p => !used.has(p)) ?? inTurn[0]!;
    plants.set(h.id, plant);
    used.add(plant);
  }
  return plants;
}

/** A plant for a new goal: one of the right size that is not in the garden yet, when there is one. */
export function freshPlant(data: View, size: Size): Plant {
  const used = new Set([...plantsOf(data.habits.filter(h => !h.archived)).values(), ...data.plan.goals.map(g => g.plant)]), kinds = ofSize(size);
  return kinds.find(p => !used.has(p)) ?? kinds[data.plan.goals.length % kinds.length]!;
}

export interface Planting {
  id: string;
  name: string;
  plant: Plant;
  size: Size;
  seed: number;
  grown: number[];
  /** Under the name: how it stands. */
  text: string;
  thirsty: boolean;
  /** The habits that water it. */
  waters: string[];
  habit?: Habit;
  goal?: Goal;
}

/** Most fully grown plants to show for a goal that was reached again and again. */
const MOST: Record<Size, number> = { flower: 8, bush: 2, tree: 2, giant: 2 };

/** Everything in the garden on one day: a planting for each habit and each goal. */
export function plantings(data: View, date: string, now = date): Planting[] {
  const habits = data.habits.filter(h => !h.archived), plants = plantsOf(habits);
  /* Looking back in time, only what was already planted is there. */
  const past = date < now;
  return [
    ...habits.filter(h => !past || firstDay(h, data.log, now) <= date).map((habit): Planting => {
      const { times, grown, thirsty } = habitGrowth(habit, data.log, date), plant = plants.get(habit.id)!;
      return { id: habit.id, name: habit.name, plant, size: SPECIES[plant].size, seed: numberOf(habit.id), grown, thirsty, text: times ? `${Math.ceil(times)} ${times <= 1 ? 'time' : 'times'}` : 'Just planted', waters: [habit.id], habit };
    }),
    ...data.plan.goals.filter(g => !past || g.start <= date).map((goal): Planting => {
      const { now: g, reached } = allRounds(goal, data.habits, data.log, date), size = SPECIES[goal.plant].size;
      const before = Array<number>(Math.min(MOST[size], reached)).fill(1);
      return { id: goal.id, name: goal.name, plant: goal.plant, size, seed: numberOf(goal.id), grown: [...before, g.grown], thirsty: g.thirsty && !isOver(goal, date), text: `${Math.round(g.grown * 100)}%${reached ? `, reached ${reached}×` : ''}`, waters: goal.habits, goal };
    }),
  ];
}

/** The first day anything was in the garden. */
export function firstPlanted(data: View, now: string): string {
  const days = [...data.habits.filter(h => !h.archived).map(h => firstDay(h, data.log, now)), ...data.plan.goals.map(g => g.start)];
  return days.reduce((a, b) => (b < a ? b : a), now);
}
