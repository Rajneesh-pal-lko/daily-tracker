import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { addDays } from '@/lib/dates';
import { growth, standing } from '@/lib/growth';
import { applyOp, emptyData } from '@/lib/ops';
import { OLD_PLAN_DATE, extrasOp, goalOp, readPlan, removeGoalOp, type Goal } from '@/lib/plan';
import { viewOf } from '@/lib/view';
import type { TrackerData } from '@/lib/types';
import { fakeSheet } from '../support/fake-sheet';

const START = '2027-03-01';
const run = { ...newHabit('Run'), id: 'r', start: START };
const goal = (part: Partial<Goal> = {}): Goal => ({ id: 'g', name: 'Run 10 km', plant: 'mango', reward: '', period: 'own', repeat: false, start: START, end: addDays(START, 13), habits: ['r'], steps: [], ...part });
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
  it('gives a finished task a big watering, or one on a goal for a week or with no habits', () => {
    const steps = [{ text: 'Buy shoes', done: START }, { text: 'Sign up' }];
    expect(growth(goal({ steps }), [run], {}, START)).toMatchObject({ water: 3, total: 12 + 6 });
    expect(growth(goal({ habits: [], steps }), [run], {}, START)).toMatchObject({ water: 1, total: 2, grown: 0.5 });
    const week = goal({ period: 'week', end: addDays(START, 6), steps: [{ text: 'Buy shoes' }], habits: [] });
    expect(standing(week, growth(week, [run], {}, START), START)).toBe('1 to go by Sunday.');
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
  const steps = [{ text: '=1+1 {"x"}', done: START }], second = goal({ id: 'g2', name: 'Read' });
  const connect = () => {
    const s = fakeSheet();
    const send = (fn: string, ops?: unknown) => JSON.parse(s.post(JSON.stringify({ key: s.key(), fn, ops })));
    return { load: () => send('getData') as TrackerData, save: (...ops: unknown[]) => { send('applyOps', ops); } };
  };
  const old = (note: string): TrackerData => ({ ...emptyData(), log: { [OLD_PLAN_DATE]: { v: {}, note } } });

  it('comes back unchanged from the sheet, with the script as it is', () => {
    const { load, save } = connect(), none = emptyData();
    save({ t: 'habit', habit: run }, { t: 'set', date: START, id: 'r', v: 'Done' }, goalOp(none, goal({ steps })), extrasOp(none, 'r', { monthly: 4, plant: 'maple' }));
    const view = viewOf(load(), START);
    expect(view.plan).toEqual({ goals: [goal({ steps })], monthly: { r: 4 }, plants: { r: 'maple' } });
    expect(view.habits[0]).toMatchObject({ name: 'Run', monthly: 4, plant: 'maple' });
    expect(Object.keys(view.log)).toEqual([START]);
    save(extrasOp(load(), 'r', {}), removeGoalOp(load(), 'g'));
    expect(viewOf(load(), START).plan).toEqual({ goals: [], monthly: {}, plants: {} });
  });
  it('keeps a goal added on another device when this one still has an old copy', () => {
    const { load, save } = connect();
    save(goalOp(emptyData(), goal()));
    const stale = load();
    save(goalOp(load(), second));
    save(goalOp(stale, goal({ steps })));
    expect(readPlan(load()).goals).toEqual([goal({ steps }), second]);
  });
  it('still reads goals saved by the first version, and can edit and remove them', () => {
    let data = old(`Goals. ${JSON.stringify({ goals: [goal(), second], monthly: { r: 4 } })}`);
    expect(readPlan(data)).toEqual({ goals: [goal(), second], monthly: { r: 4 }, plants: {} });
    data = applyOp(data, goalOp(data, goal({ name: 'New name' })));
    data = applyOp(data, removeGoalOp(data, 'g2'));
    data = applyOp(data, extrasOp(data, 'r', {}));
    expect(readPlan(data)).toEqual({ goals: [goal({ name: 'New name' })], monthly: {}, plants: {} });
  });
  it('gives every goal a day of its own', () => {
    const data = Array.from({ length: 300 }, (_, i) => goal({ id: `x${i}` })).reduce((d, g) => applyOp(d, goalOp(d, g)), emptyData());
    expect(readPlan(data).goals).toHaveLength(300);
    expect(viewOf(data, START).log).toEqual({});
  });
  it('is empty when there is none, and skips what makes no sense', () => {
    for (const data of [emptyData(), old('hello'), old('{"goals":[null,{"id":"a"},7],"monthly":{"r":"x","q":0}}')]) expect(readPlan(data)).toEqual({ goals: [], monthly: {}, plants: {} });
  });
  it('works out the period of a goal that was saved without one', () => {
    const saved = ([start, end]: string[]) => readPlan(old(JSON.stringify({ goals: [{ id: 'g', name: 'x', plant: 'gone', start, end }] }))).goals[0];
    expect([[START, START], [START, addDays(START, 6)], [START, '2027-03-31'], [START, addDays(START, 65)], ['2027-01-01', '2027-12-31']].map(d => saved(d)?.period)).toEqual(['day', 'week', 'month', 'own', 'year']);
    expect(saved([START, START])).toMatchObject({ plant: 'mango', repeat: false });
  });
});
