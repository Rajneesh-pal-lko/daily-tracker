import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { addDays } from '@/lib/dates';
import { firstPlanted, habitGrowth, plantings, plantsOf } from '@/lib/garden';
import { allRounds, standing } from '@/lib/growth';
import type { Goal, View } from '@/lib/plan';
import { choices, current, firstChoice, isOver, rounds, tick } from '@/lib/rounds';
import { sampleData } from '@/lib/sample';
import { SPECIES } from '@/lib/species';
import { viewOf } from '@/lib/plan';
import type { Habit, TrackerData } from '@/lib/types';

const MON = '2027-03-01'; // a Monday
const habit = (id: string, part: Partial<Habit> = {}): Habit => ({ ...newHabit(id), id, start: MON, ...part });
const goal = (part: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Goal', plant: 'daisy', reward: '', period: 'day', repeat: true, start: MON, end: MON, habits: [], steps: [], ...part });
/** The habit done on these days after MON. */
const did = (id: string, days: number[]) => Object.fromEntries(days.map(d => [addDays(MON, d), { v: { [id]: 'Done' } }])) as TrackerData['log'];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('goals for a day, week, month or year', () => {
  it('offers this one from today, and the next one in full', () => {
    expect(choices('week', '2027-03-04')).toEqual([{ name: 'This week', start: '2027-03-04', end: '2027-03-07' }, { name: 'Next week', start: '2027-03-08', end: '2027-03-14' }]);
    expect(choices('month', '2027-12-10').map(c => [c.name, c.end])).toEqual([['December', '2027-12-31'], ['January', '2028-01-31']]);
    expect(choices('day', '2027-12-31')[1]).toEqual({ name: 'Tomorrow', start: '2028-01-01', end: '2028-01-01' });
  });
  it('starts with the next one when this one is nearly over', () => {
    expect(firstChoice('year', '2026-12-22')).toEqual({ start: '2027-01-01', end: '2027-12-31' });
    expect(firstChoice('year', '2027-05-01').start).toBe('2027-05-01');
    expect(firstChoice('month', '2027-02-26').start).toBe('2027-03-01');
    expect(firstChoice('week', '2027-03-07').start).toBe('2027-03-08');
    expect(firstChoice('day', '2027-03-07').start).toBe('2027-03-07');
  });
  it('starts again when its day, week, month or year is over', () => {
    const spans = (period: 'day' | 'week' | 'month' | 'year', start: string, end: string, now: string) => rounds(goal({ period, start, end }), now).map(r => `${r.start} ${r.end}`);
    expect(spans('day', '2027-12-31', '2027-12-31', '2028-01-01')).toEqual(['2027-12-31 2027-12-31', '2028-01-01 2028-01-01']);
    expect(spans('week', '2027-03-04', '2027-03-07', '2027-03-15')).toEqual(['2027-03-04 2027-03-07', '2027-03-08 2027-03-14', '2027-03-15 2027-03-21']);
    expect(spans('month', '2028-01-20', '2028-01-31', '2028-02-29')).toEqual(['2028-01-20 2028-01-31', '2028-02-01 2028-02-29']);
    expect(spans('year', '2027-01-01', '2027-12-31', '2028-01-01')).toHaveLength(2);
    expect(rounds(goal({ repeat: false }), '2027-04-01')).toHaveLength(1);
    expect(isOver(goal({ repeat: false }), '2027-03-02')).toBe(true);
    expect(isOver(goal(), '2027-03-02')).toBe(false);
  });
  it('remembers the tasks of earlier rounds, and starts each round with none done', () => {
    let g = goal({ steps: [{ text: 'Plan the day' }] });
    for (const d of [0, 1, 3]) g = tick(g, 0, addDays(MON, d));
    expect(current(g, addDays(MON, 4)).steps).toEqual([{ text: 'Plan the day' }]);
    expect(allRounds(g, [], {}, addDays(MON, 4))).toMatchObject({ earlier: [1, 1, 0, 1], reached: 3 });
    const undone = tick(g, 0, addDays(MON, 3));
    expect(allRounds(undone, [], {}, addDays(MON, 4))).toMatchObject({ earlier: [1, 1, 0, 0] });
    expect(tick(undone, 0, addDays(MON, 3))).toEqual(g);
  });
  it('takes back a finished task of a goal that does not repeat, even on a later day', () => {
    const g = tick(goal({ repeat: false, period: 'month', end: '2027-03-31', steps: [{ text: 'a' }] }), 0, MON);
    expect(g.steps).toEqual([{ text: 'a', done: MON }]);
    expect(tick(g, 0, addDays(MON, 5)).steps).toEqual([{ text: 'a' }]);
  });
  it('counts every linked habit once on a goal for one day', () => {
    const habits = [habit('a'), habit('b', { goal: 3 }), habit('c', { monthly: 4 })], g = goal({ habits: ['a', 'b', 'c'] });
    const log = { [MON]: { v: { a: 'Done', b: 'Done' } } };
    const r = allRounds(g, habits, log, MON);
    expect(r.now).toMatchObject({ water: 2, total: 3 });
    expect(standing(r.goal, r.now, MON)).toBe('1 to go today.');
  });
  it('needs a weekly habit as often as it is planned, and a daily one with one day off', () => {
    const week = goal({ period: 'week', end: addDays(MON, 6) });
    expect(allRounds({ ...week, habits: ['a'] }, [habit('a')], {}, MON).now.total).toBe(6);
    const r = allRounds({ ...week, habits: ['b'] }, [habit('b', { goal: 5 })], did('b', [0, 1]), addDays(MON, 2));
    expect(r.now.total).toBe(5);
    expect(standing(r.goal, r.now, addDays(MON, 2))).toBe('3 to go by Sunday.');
  });
});

describe('the garden', () => {
  it('starts a habit as a seed, and adds plants as it is kept up', () => {
    const h = habit('h'), at = (n: number) => habitGrowth(h, did('h', range(n)), addDays(MON, n));
    expect(at(0)).toMatchObject({ times: 0, grown: [0], next: 0 });
    expect(at(1).grown[0]).toBeGreaterThan(0.08);
    expect(at(6)).toMatchObject({ next: 1 });
    expect(at(21).grown[0]).toBe(1);
    expect([1, 7, 21, 30, 66, 100, 300].map(n => at(n).grown.length)).toEqual([1, 2, 3, 4, 5, 6, 9]);
  });
  it('lets three times a week grow as fast as every day', () => {
    const weekly = habitGrowth(habit('h', { goal: 3 }), did('h', range(9)), addDays(MON, 30));
    expect(weekly.grown[0]).toBeCloseTo((21 / 66) ** 0.7);
  });
  it('never shrinks, and only looks thirsty', () => {
    const h = habit('h'), log = did('h', range(10)), early = habitGrowth(h, log, addDays(MON, 9)), late = habitGrowth(h, log, addDays(MON, 60));
    expect(late.grown).toEqual(early.grown);
    expect([early.thirsty, late.thirsty]).toEqual([false, true]);
  });
  it('gives habits different plants of the right size, and keeps to the one that was chosen', () => {
    const habits = [...range(5).map(i => habit(`d${i}`)), habit('w', { goal: 2 }), habit('m', { monthly: 3, plant: 'maple' }), habit('x', { plant: 'maple' })];
    const plants = plantsOf(habits);
    expect(new Set(range(5).map(i => plants.get(`d${i}`))).size).toBe(5);
    expect(['d0', 'w', 'm', 'x'].map(id => SPECIES[plants.get(id)!].size)).toEqual(['flower', 'bush', 'tree', 'flower']);
    expect(plants.get('m')).toBe('maple');
    expect(plantsOf([...habits].reverse())).toEqual(plantsOf(habits));
  });
  it('can go back in time, to when less was planted', () => {
    const view: View = viewOf(sampleData('2027-06-15')), all = plantings(view, '2027-06-15');
    expect(all).toHaveLength(view.habits.length + view.plan.goals.length);
    const start = firstPlanted(view, '2027-06-15'), then = plantings(view, start, '2027-06-15');
    expect(then.length).toBe(view.habits.length);
    expect(then.every(p => p.grown.length === 1 && p.grown[0]! < 0.3)).toBe(true);
  });
});
