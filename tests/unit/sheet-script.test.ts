import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { fakeSheet } from '../support/fake-sheet';

const gym = { ...newHabit('Gym'), id: 'g', start: '2027-01-01' };

describe('Code.gs', () => {
  it('refuses requests without the right key', () => {
    const s = fakeSheet();
    expect(s.key()).toHaveLength(64);
    for (const body of [{ fn: 'getData' }, { key: '', fn: 'getData' }, { key: 'x', fn: 'applyOps', ops: [] }])
      expect(JSON.parse(s.post(JSON.stringify(body))).error).toMatch(/key is not right/);
    expect(JSON.parse(s.post('not json')).error).toBeTruthy();
  });

  it('keeps the same key when setup runs again', () => {
    const s = fakeSheet(), key = s.key();
    s.setup();
    expect(s.key()).toBe(key);
  });

  it('puts one edit warning on every tab, however often setup runs', () => {
    const s = fakeSheet();
    s.setup();
    expect(s.protections()).toEqual({ Habits: [true], Log: [true], Connect: [true] });
  });

  it('writes days in date order and reads everything back', () => {
    const s = fakeSheet();
    s.send('applyOps', [
      { t: 'habit', habit: gym },
      { t: 'set', date: '2027-01-05', id: 'g', v: 'Done' },
      { t: 'set', date: '2027-01-03', id: 'g', v: 'Partly' },
      { t: 'day', date: '2027-01-05', field: 'note', v: '=SUM(1) <b>hi</b>' },
      { t: 'day', date: '2027-01-05', field: 'mood', v: 'Good' },
    ]);
    const data = s.send('getData');
    expect(s.log().map(r => r[3])).toEqual(['Partly', 'Done']);
    expect(data.habits).toEqual([gym]);
    expect(data.log).toEqual({ '2027-01-03': { v: { g: 'Partly' } }, '2027-01-05': { v: { g: 'Done' }, note: '=SUM(1) <b>hi</b>', mood: 'Good' } });
  });

  it('gives the same result when a change is sent twice', () => {
    const s = fakeSheet();
    s.send('applyOps', [{ t: 'habit', habit: gym }, { t: 'set', date: '2027-01-05', id: 'g', v: 'Done' }]);
    const [a, b, c] = gym.key;
    const swap = [{ t: 'habit', habit: { ...gym, key: [{ ...a!, label: 'Partly', was: 'Done' }, { ...b!, label: 'Done', was: 'Partly' }, c!] } }];
    s.send('applyOps', swap);
    s.send('applyOps', swap);
    expect(s.log()[0]![3]).toBe('Partly');
  });

  it('accepts a habit typed straight into the sheet', () => {
    const s = fakeSheet();
    s.send('getData');
    s.habits().push(['', 'Walk']);
    expect(s.send('getData').habits[0]).toMatchObject({ name: 'Walk', goal: 7, archived: false });
    expect(s.logHeader()[3]).toBe('Walk');
  });
});
