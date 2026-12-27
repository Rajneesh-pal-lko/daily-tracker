import { describe, expect, it } from 'vitest';
import { applyOp, emptyData } from '@/lib/ops';
import { MOST_IN_PAD, padIdOf, padOp, readPads, withPrompt } from '@/lib/pads';
import { goalOp, ownerOf, readPlan, removeGoalOp, type Goal } from '@/lib/plan';
import { parseNote } from '@/lib/notes';
import type { TrackerData } from '@/lib/types';
import { viewOf } from '@/lib/view';
import { newWish } from '@/lib/wishes';
import { fakeSheet } from '../support/fake-sheet';

const NOW = '2026-12-28';
const goal = (id: string): Goal => ({ id, name: `Goal ${id}`, plant: 'mango', reward: '', period: 'month', repeat: false, start: NOW, end: NOW, habits: [], steps: [] });

describe('workpads', () => {
  it.each(['apps-script/Code.gs', 'tests/support/old/Code-1.gs'])('come back unchanged from the sheet with %s, however long', file => {
    const sheet = fakeSheet(file), written = '=1+1 "a" {b}\n• ₹500 😀\n'.repeat(1000).slice(0, MOST_IN_PAD);
    const op = padOp(emptyData(), 'g1', written);
    expect(op.t === 'day' && op.v.length).toBeLessThan(50_000);
    expect(padOp(emptyData(), 'g1', '"\n'.repeat(MOST_IN_PAD))).toSatisfy((o: typeof op) => o.t === 'day' && o.v.length < 50_000);
    sheet.send('applyOps', [op]);
    expect(readPads(sheet.send('getData') as TrackerData)).toEqual({ g1: written });
  });
  it('have a day of their own, next to 300 goals, and stay out of goals and days', () => {
    let data = emptyData();
    for (let i = 0; i < 300; i++) { data = applyOp(data, goalOp(data, goal(`g${i}`))); data = applyOp(data, padOp(data, `g${i}`, `How ${i}`)); }
    data = applyOp(data, padOp(data, 'g7', 'Better'));
    data = applyOp(data, padOp(data, 'g8', ''));
    data = applyOp(data, removeGoalOp(data, 'g9'));
    const view = viewOf(data, NOW);
    expect(view.plan.goals).toHaveLength(299);
    expect(Object.keys(view.pads)).toHaveLength(299);
    expect(view.pads).toMatchObject({ g7: 'Better', g10: 'How 10' });
    expect(view.pads.g8).toBeUndefined();
    expect(view.log).toEqual({});
  });
  it('look taken, and like nothing else, to an older version of the website', () => {
    const op = padOp(emptyData(), 'g1', 'x'), data = applyOp(applyOp(emptyData(), goalOp(emptyData(), goal('g1'))), op);
    expect(ownerOf(parseNote(op.t === 'day' ? op.v : ''))).toBe('pad-g1');
    expect(readPlan(data).goals).toEqual([goal('g1')]);
  });
  it('stay with something from the Next list when it becomes a goal', () => {
    const wishes = [newWish('a', { id: 'w1', grew: { as: 'goal', id: 'g1' } }), newWish('b', { id: 'w2' })];
    expect(['g1', 'w1', 'w2', 'g2'].map(id => padIdOf(wishes, id))).toEqual(['w1', 'w1', 'w2', 'g2']);
  });
  it('get a heading under what is there', () => {
    expect(withPrompt('', 'My strategy')).toBe('My strategy:\n');
    expect(withPrompt('Hello \n', 'My strategy')).toBe('Hello\n\nMy strategy:\n');
  });
});
