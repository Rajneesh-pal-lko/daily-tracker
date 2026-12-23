import { plural } from './constants';
import { addDays } from './dates';
import { allRounds } from './growth';
import { isDaily, type Goal, type View } from './plan';
import { isOver } from './rounds';
import { SPECIES, numberOf, ofSize, type Plant, type Size } from './species';
import { countsAsDone, firstDay, mark } from './stats';
import type { Habit, TrackerData } from './types';

/*
 * Every day a habit is done opens one new flower. So that a year still fits in the garden, this many
 * flowers of one size turn into a few of the next size: 20 small ones become 4 big ones, 20 big ones
 * become 4 very big ones, and so on. After 365 days that is 12 very big, 12 big and 5 small flowers.
 */
export const FULL = 20, BECOME = 4;
export const FLOWER_SIZES = ['small', 'big', 'very big', 'giant'] as const;

/** How many flowers of each size stand there after this many days, the small ones first. */
export function bouquet(days: number): number[] {
  const sizes = [days];
  for (let i = 0; i < FLOWER_SIZES.length - 1 && sizes[i]! >= FULL; i++) { sizes.push(Math.floor(sizes[i]! / FULL) * BECOME); sizes[i]! %= FULL; }
  return sizes;
}
/** The size of the flowers that the latest day completed, or 0 when it only opened a small one. */
export const joined = (days: number) => { let size = 0; for (let n = FULL; days > 0 && days % n === 0 && size < FLOWER_SIZES.length - 1; n *= FULL / BECOME) size++; return size; };
/** What one more day did. */
export function news(days: number, flower: Plant): string {
  const size = joined(days);
  return size ? `${FULL} ${FLOWER_SIZES[size - 1]} flowers joined into ${BECOME} ${FLOWER_SIZES[size]} ones.` : `A new ${SPECIES[flower].name.toLowerCase()} opened.`;
}

/*
 * The bush of a weekly habit and the tree of a monthly one also grow with every time it is done. Counted in
 * "days of keeping it up", so three times a week for a week is worth as much as every day for a week. A new
 * plant joins the first at each of the marks in `from`, and is fully grown `takes` days later. Nothing ever shrinks.
 */
const PLAN: Record<'bush' | 'tree', { from: number[]; takes: number }> = {
  bush: { from: [0, 66, 180], takes: 66 },
  tree: { from: [0, 180, 300], takes: 120 },
};
/** A plant looks thirsty after this many days of its rhythm with nothing done. */
const THIRSTY_AFTER = 3;

export const sizeOf = (h: Habit): Exclude<Size, 'giant'> => (isDaily(h) ? 'flower' : h.monthly ? 'tree' : 'bush');
const perDay = (h: Habit) => (h.monthly ? h.monthly / 30 : h.goal / 7);

export interface HabitGrowth {
  /** Days it was done, also partly. */
  days: number;
  /** One for each of those days, by size. */
  flowers: number[];
  /** Its bush or tree, each from 0 to 1. A daily habit has only flowers, or a seed before its first day. */
  grown: number[];
  /** Times until one more bush or tree joins, or 0 when there is no more room. */
  next: number;
  thirsty: boolean;
}

export function habitGrowth(h: Habit, log: TrackerData['log'], now: string): HabitGrowth {
  let times = 0, count = 0, last = '';
  for (const d in log) {
    if (d > now) continue;
    const k = mark(h, log, d);
    if (!countsAsDone(k)) continue;
    count++;
    times += k?.kind === 'done' ? 1 : 0.5;
    if (d > last) last = d;
  }
  const patience = Math.max(THIRSTY_AFTER, Math.ceil(2 / perDay(h))), thirsty = !!last && last < addDays(now, -patience), size = sizeOf(h);
  if (size === 'flower') return { days: count, flowers: bouquet(count), grown: count ? [] : [0], next: 0, thirsty };
  const { from, takes } = PLAN[size], kept = times / perDay(h);
  const grown = times ? from.filter(f => f === 0 || kept >= f).map(f => Math.min(1, Math.max(0.03, (kept - f) / takes) ** 0.7)) : [0];
  const coming = from.find(f => f > kept);
  return { days: count, flowers: bouquet(count), grown, next: coming && times ? Math.max(1, Math.ceil(coming * perDay(h) - times)) : 0, thirsty };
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
  /** The plants themselves, each from 0 (a seed) to 1 (in full bloom). */
  grown: number[];
  /** Flowers by size: one for each day a habit was done, or a goal for a day was reached. */
  flowers: number[];
  /** Which flower that is. A bush or a tree has another plant's flowers at its foot. */
  flower: Plant;
  /** Under the name: how it stands. */
  text: string;
  thirsty: boolean;
  /** The habits that water it. */
  waters: string[];
  /** The goals a habit helps, or the habits that help a goal. They stand close together. */
  near: string[];
  habit?: Habit;
  goal?: Goal;
}

/** Flowers that look good under each bush and tree. */
const UNDER: Partial<Record<Plant, Plant>> = {
  rose: 'lavender', hydrangea: 'daisy', jasmine: 'poppy', berry: 'marigold', fern: 'tulip',
  blossom: 'tulip', orange: 'marigold', wisteria: 'daisy', maple: 'lavender', birch: 'poppy',
};
export const flowerOf = (plant: Plant): Plant => UNDER[plant] ?? plant;

/** Most fully grown plants to show for a goal that was reached again and again. */
const MOST: Record<Size, number> = { flower: 0, bush: 2, tree: 2, giant: 2 };

/** Everything in the garden on one day: a planting for each habit and each goal. */
export function plantings(data: View, date: string, now = date): Planting[] {
  const habits = data.habits.filter(h => !h.archived), plants = plantsOf(habits);
  /* Looking back in time, only what was already planted is there. */
  const past = date < now;
  return [
    ...habits.filter(h => !past || firstDay(h, data.log, now) <= date).map((habit): Planting => {
      const { days, grown, flowers, thirsty } = habitGrowth(habit, data.log, date), plant = plants.get(habit.id)!;
      return {
        id: habit.id, name: habit.name, plant, size: SPECIES[plant].size, seed: numberOf(habit.id), grown, flowers, flower: flowerOf(plant), thirsty, text: days ? plural(days, 'time') : habit.start > date ? 'Starts later' : 'Just planted',
        waters: [habit.id], near: data.plan.goals.filter(g => g.habits.includes(habit.id)).map(g => g.id), habit,
      };
    }),
    ...data.plan.goals.filter(g => !past || g.start <= date).map((goal): Planting => {
      const { now: g, reached } = allRounds(goal, data.habits, data.log, date), { size } = SPECIES[goal.plant];
      const before = Array<number>(Math.min(MOST[size], reached)).fill(1);
      return {
        id: goal.id, name: goal.name, plant: goal.plant, size, seed: numberOf(goal.id), grown: [...before, g.grown], flowers: size === 'flower' ? bouquet(reached) : [0], flower: goal.plant,
        thirsty: g.thirsty && !isOver(goal, date), text: `${Math.round(g.grown * 100)}%${reached ? `, reached ${reached}×` : ''}`, waters: goal.habits, near: goal.habits, goal,
      };
    }),
  ];
}

/** The first day anything was in the garden. */
export function firstPlanted(data: View, now: string): string {
  const days = [...data.habits.filter(h => !h.archived).map(h => firstDay(h, data.log, now)), ...data.plan.goals.map(g => g.start)];
  return days.reduce((a, b) => (b < a ? b : a), now);
}
