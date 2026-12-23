import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { addDays } from '@/lib/dates';
import { bouquet, firstPlanted, habitGrowth, joined, news, plantings, plantsOf } from '@/lib/garden';
import { allRounds, standing } from '@/lib/growth';
import { arrange } from '@/lib/layout';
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
  it('opens one flower a day, and joins every 20 into 4 of the next size', () => {
    expect([0, 1, 19].map(bouquet)).toEqual([[0], [1], [19]]);
    expect([20, 21, 99].map(bouquet)).toEqual([[0, 4], [1, 4], [19, 16]]);
    expect([100, 365].map(bouquet)).toEqual([[0, 0, 4], [5, 12, 12]]);
    expect(bouquet(500)).toEqual([0, 0, 0, 4]);
    expect(Math.max(...range(2000).map(n => bouquet(n).reduce((a, b) => a + b)))).toBeLessThan(80);
  });
  it('says what a day did, also when more than one size joins at once', () => {
    expect([1, 19, 20, 21, 40, 100, 200, 500].map(joined)).toEqual([0, 0, 1, 0, 1, 2, 2, 3]);
    for (const n of range(1200).slice(1)) expect(joined(n), `day ${n}`).toBe(bouquet(n - 1).reduce((most, had, i) => ((bouquet(n)[i] ?? 0) < had ? i + 1 : most), 0));
    expect(news(3, 'daisy')).toBe('A new daisy opened.');
    expect(news(20, 'daisy')).toBe('20 small flowers joined into 4 big ones.');
    expect(news(100, 'daisy')).toBe('20 big flowers joined into 4 very big ones.');
  });
  it('starts a daily habit as a seed, counts the days it was done, and takes one back', () => {
    const h = habit('h'), at = (n: number) => habitGrowth(h, did('h', range(n)), addDays(MON, n));
    expect(at(0)).toMatchObject({ days: 0, flowers: [0], grown: [0] });
    expect(at(20)).toMatchObject({ days: 20, flowers: [0, 4], grown: [] });
    expect(at(19).flowers).toEqual([19]);
  });
  it('grows the bush of a weekly habit and the tree of a monthly one, with a flower for each time', () => {
    const weekly = (n: number) => habitGrowth(habit('h', { goal: 3 }), did('h', range(n)), addDays(MON, 90));
    expect(weekly(0).grown).toEqual([0]);
    expect(weekly(9)).toMatchObject({ days: 9, flowers: [9], next: 20 });
    expect(weekly(9).grown[0]).toBeCloseTo((21 / 66) ** 0.7);
    expect([1, 28, 29, 78].map(n => weekly(n).grown.length)).toEqual([1, 1, 2, 3]);
    expect(weekly(78).next).toBe(0);
    expect(habitGrowth(habit('m', { monthly: 3 }), did('m', [0, 9]), addDays(MON, 9))).toMatchObject({ days: 2, flowers: [2] });
  });
  it('never shrinks, and only looks thirsty', () => {
    const h = habit('h', { goal: 5 }), log = did('h', range(10)), early = habitGrowth(h, log, addDays(MON, 9)), late = habitGrowth(h, log, addDays(MON, 60));
    expect([late.grown, late.flowers]).toEqual([early.grown, early.flowers]);
    expect([early.thirsty, late.thirsty]).toEqual([false, true]);
  });
  it('leaves a flower for each day a daily goal was reached', () => {
    let g = goal({ plant: 'tulip', steps: [{ text: 'Plan the day' }] });
    for (const d of [0, 1, 3]) g = tick(g, 0, addDays(MON, d));
    const view: View = { ...viewOf(sampleData('2027-06-15'), '2027-06-15'), habits: [], log: {}, plan: { ...viewOf(sampleData('2027-06-15'), '2027-06-15').plan, goals: [g] } };
    expect(plantings(view, addDays(MON, 4))[0]).toMatchObject({ flowers: [3], flower: 'tulip', text: '0%, reached 3×' });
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
    const view: View = viewOf(sampleData('2027-06-15'), '2027-06-15'), all = plantings(view, '2027-06-15');
    expect(all).toHaveLength(view.habits.length + view.plan.goals.length);
    const start = firstPlanted(view, '2027-06-15'), then = plantings(view, start, '2027-06-15');
    expect(then.length).toBe(view.habits.length);
    expect(then.every(p => p.flowers.reduce((a, b) => a + b) <= 1 && p.grown.every(g => g < 0.3))).toBe(true);
  });
  it('puts each habit near its goals, and each goal near its habits', () => {
    const all = plantings(viewOf(sampleData('2027-06-15'), '2027-06-15'), '2027-06-15');
    for (const p of all) for (const id of p.near) expect(all.find(q => q.id === id)?.near).toContain(p.id);
    expect(all.some(p => p.near.length)).toBe(true);
  });
});

describe('where everything stands', () => {
  const sizes = ['flower', 'flower', 'bush', 'tree', 'giant'] as const;
  const some = (n: number) => range(n).map(i => ({ id: `p${String(i).padStart(3, '0')}`, seed: i * 7919 + 13, size: sizes[i % sizes.length]!, near: [] as string[] }));
  const widths = [340, 390, 768, 1280, 2094];

  it('is inside the garden, on the lawn, at every width', () => {
    for (const how of ['natural', 'rows', 'strip'] as const) for (const w of widths) for (const n of [1, 12, 40]) {
      const place = arrange(some(n), w, how);
      expect(place.spots.size).toBe(n);
      for (const [id, { x, y }] of place.spots) expect(x > 0 && x < place.w && y > place.horizon && y < place.h, `${how} ${w} ${n} ${id}`).toBe(true);
    }
  });
  it('is the same every time, and stays when something new is planted', () => {
    for (const w of widths) {
      const before = arrange(some(11), w, 'natural'), after = arrange(some(12), w, 'natural');
      expect([...arrange([...some(11)].reverse(), w, 'natural').spots]).toEqual([...before.spots]);
      if (after.h === before.h) for (const [id, spot] of before.spots) expect(after.spots.get(id)).toEqual(spot);
    }
  });
  it('is scattered: no two in one line, and none on top of another', () => {
    const spots = [...arrange(some(12), 1280, 'natural').spots.values()];
    expect(new Set(spots.map(s => s.y)).size).toBeGreaterThan(9);
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, (a.y - b.y) * 2)).toBeGreaterThan(70);
  });
  it('has one part for each size in rows, the great trees at the back', () => {
    const plants = some(20), { rows, spots } = arrange(plants, 1280, 'rows');
    expect(rows.map(r => r.size)).toEqual(['giant', 'tree', 'bush', 'flower']);
    for (const { size, feet } of rows) expect(new Set(plants.filter(p => p.size === size).map(p => spots.get(p.id)!.y))).toEqual(new Set(feet.map(Math.round)));
  });
});
