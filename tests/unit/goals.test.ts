import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { addDays } from '@/lib/dates';
import { growth, standing } from '@/lib/growth';
import { applyOp, emptyData } from '@/lib/ops';
import { PLAN_DATE, planOp, readPlan, viewOf, type Goal, type Plan } from '@/lib/plan';
import type { TrackerData } from '@/lib/types';
import { fakeSheet } from '../support/fake-sheet';

const START = '2027-03-01';
const run = { ...newHabit('Run'), id: 'r', start: START };
const goal = (part: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Run 10 km', plant: 'mango', reward: '', start: START, end: addDays(START, 13), habits: ['r'], steps: [], ...part });
const did = (labels: string[]) => Object.fromEntries(labels.map((v, i) => [addDays(START, i), { v: v ? { r: v } : {} }])) as TrackerData['log'];

describe('growth', () => {
  it('grows with each day done, half for partly, and nothing for a miss', () => {
    const g = growth(goal(), [run], did(['Done', 'Partly', 'Not done', 'Done']), addDays(START, 3));
    expect(g).toMatchObject({ water: 2.5, total: 12, grown: 2.5 / 12, dry: 0, thirsty: false });
    expect(g.line).toEqual([1, 1.5, 1.5, 2.5].map(w => w / 12));
  });
  it('ignores other habits, and days before the start or in the future', () => {
    const log = { ...did(['Done']), '2027-02-27': { v: { r: 'Done' } }, '2027-03-09': { v: { r: 'Done' } } };
    expect(growth(goal(), [run], log, START).water).toBe(1);
    expect(growth(goal({ habits: ['x'] }), [run], log, START)).toMatchObject({ water: 0, total: 0, grown: 0 });
  });
  it('gives a finished task a big watering, even with no habit', () => {
    const steps = [{ text: 'Buy shoes', done: START }, { text: 'Sign up' }];
    expect(growth(goal({ habits: [], steps }), [run], {}, START)).toMatchObject({ water: 3, total: 6, grown: 0.5 });
  });
  it('gets thirsty after some dry days, never shrinks, and never passes fully grown', () => {
    const long = goal({ end: addDays(START, 27) }), dry = growth(long, [run], did(['Done', 'Done']), addDays(START, 6));
    expect(dry).toMatchObject({ thirsty: true, dry: 5, grown: 2 / 24 });
    expect(standing(long, dry, addDays(START, 6))).toContain('A little behind');
    const late = growth(goal(), [run], {}, addDays(START, 12));
    expect(standing(goal(), late, addDays(START, 12))).toContain('later date');
    const full = growth(goal(), [run], did(Array<string>(12).fill('Done')), addDays(START, 11));
    expect(full).toMatchObject({ grown: 1, thirsty: false });
    expect(standing(goal(), full, addDays(START, 11))).toContain('Fully grown');
  });
});

describe('a forgiving plan', () => {
  it('stays on track with one day off a week', () => {
    const g = growth(goal(), [run], did(['Done', 'Done', '', 'Done', 'Done', 'Done', 'Done']), addDays(START, 7));
    expect(standing(goal(), g, addDays(START, 7))).toBe('On track.');
  });
  it('waits longer before a plant of a monthly habit looks thirsty', () => {
    const monthly = { ...run, monthly: 4 }, end = addDays(START, 99);
    expect(growth(goal({ end }), [monthly], did(['Done']), addDays(START, 10)).thirsty).toBe(false);
    expect(growth(goal({ end }), [monthly], did(['Done']), addDays(START, 25)).thirsty).toBe(true);
  });
});

describe('plan', () => {
  const plan: Plan = { goals: [goal({ steps: [{ text: '=1+1 {"x"}', done: START }] })], monthly: { r: 4 } };

  it('comes back unchanged from the sheet, with the script as it is', () => {
    const s = fakeSheet();
    const send = (fn: string, ops?: unknown) => JSON.parse(s.post(JSON.stringify({ key: s.key(), fn, ops })));
    send('applyOps', [{ t: 'habit', habit: run }, { t: 'set', date: START, id: 'r', v: 'Done' }, planOp(plan)]);
    const view = viewOf(send('getData') as TrackerData);
    expect(view.plan).toEqual(plan);
    expect(view.habits[0]).toMatchObject({ name: 'Run', monthly: 4 });
    expect(Object.keys(view.log)).toEqual([START]);
  });
  it('is empty when there is none, and skips what makes no sense', () => {
    expect(readPlan(emptyData())).toEqual({ goals: [], monthly: {} });
    const bad = (note: string) => readPlan({ ...emptyData(), log: { [PLAN_DATE]: { v: {}, note } } });
    expect(bad('hello')).toEqual({ goals: [], monthly: {} });
    expect(bad('{"goals":[null,{"id":"a"},7],"monthly":{"r":"x","q":0}}')).toEqual({ goals: [], monthly: {} });
  });
  it('leaves the tracker itself alone', () => {
    const data = applyOp(emptyData(), planOp(plan));
    expect(viewOf(data).log).toEqual({});
    expect(data.log[PLAN_DATE]).toBeDefined();
  });
});
