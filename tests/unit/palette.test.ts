import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { withMarkers } from '@/lib/palette';
import type { Habit } from '@/lib/types';

const habit = (id: string): Habit => ({ ...newHabit(id), id });
const done = (h: Habit) => h.key[0]!.color;

describe('marker colours', () => {
  it('gives each habit its own, which stays when others are moved, added or saved', () => {
    const [a, b, c] = withMarkers([habit('a'), habit('b'), habit('c')]) as [Habit, Habit, Habit];
    expect(new Set([a, b, c].map(done)).size).toBe(3);
    expect(withMarkers([habit('c'), habit('a'), habit('b')]).map(done)).toEqual([c, a, b].map(done));
    expect(withMarkers([habit('a'), b, habit('c'), habit('d')]).slice(0, 3).map(done)).toEqual([a, b, c].map(done));
  });
  it('never touches a colour the person chose, or a label', () => {
    const own = habit('a');
    own.key[0] = { label: 'Yes', color: '#123456', kind: 'done' };
    const shown = withMarkers([own])[0]!;
    expect(done(shown)).toBe('#123456');
    expect(shown.key.map(k => k.label)).toEqual(['Yes', 'Partly', 'Not done']);
  });
  it('still works with more habits than markers', () => {
    expect(withMarkers(Array.from({ length: 12 }, (_, i) => habit(`h${i + 10}`))).every(h => done(h) !== '#6FAF8B')).toBe(true);
  });
});
