import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { addDays } from '@/lib/dates';
import { growth } from '@/lib/growth';
import { applyOp, emptyData } from '@/lib/ops';
import { extrasOp, type Goal } from '@/lib/plan';
import { viewOf } from '@/lib/view';
import { dayShare, isColoured, mark, rate, streak } from '@/lib/stats';
import type { Habit, TrackerData } from '@/lib/types';

const NOW = '2027-01-10';
const gym = (part: Partial<Habit> = {}): Habit => ({ ...newHabit('Gym'), id: 'g', start: '2027-01-01', ...part });
/** A tracker with one habit, done on these days of January. */
const with_ = (habit: Habit, done: number[] = []): TrackerData => ({ ...emptyData(), habits: [habit], log: Object.fromEntries(done.map(d => [`2027-01-${String(d).padStart(2, '0')}`, { v: { g: 'Done' } }])) });
const see = (data: TrackerData, now = NOW) => viewOf(data, now);
/** One letter per day of January: D done, n left empty too long, . still open or not counted */
const days = (data: TrackerData, now = NOW) => { const v = see(data, now); return Array.from({ length: 10 }, (_, i) => { const k = mark(v.habits[0]!, v.log, addDays('2027-01-01', i)); return !k ? '.' : k.auto ? 'n' : 'D'; }).join(''); };

describe('a day left empty', () => {
  it('counts as not done from the second day after it, and is open until then', () => {
    expect(days(with_(gym(), [1, 2, 4]))).toBe('DDnDnnnn..');
    expect(days(with_(gym()), '2027-01-02')).toBe('..........');
    expect(days(with_(gym()), '2027-01-03')).toBe('n.........');
  });
  it('is not saved, and a mark made later still counts', () => {
    const data = with_(gym(), [1]), before = structuredClone(data);
    see(data);
    expect(data).toEqual(before);
    expect(days(applyOp(data, { t: 'set', date: '2027-01-03', id: 'g', v: 'Done' }))).toBe('DnDnnnnn..');
  });
  it('gets the colour chosen for a missed day, or a grey one', () => {
    const own = gym({ key: [{ label: 'Yes', color: '#111111', kind: 'done' }, { label: 'Skipped', color: '#222222', kind: 'missed' }] });
    const look = (h: Habit) => { const v = see(with_(h)); return mark(v.habits[0]!, v.log, '2027-01-05'); };
    expect(look(own)).toEqual({ label: 'Skipped', color: '#222222', kind: 'missed', auto: 'day' });
    expect(look(gym({ key: own.key.slice(0, 1) }))).toMatchObject({ label: 'Not done', kind: 'missed', auto: 'day' });
  });
  it('means nothing for a habit that is not daily or is archived', () => {
    expect(days(with_(gym({ goal: 3 }), [1]))).toBe('D.........');
    expect(days(with_(gym({ archived: true }), [1]))).toBe('D.........');
    const data = with_(gym());
    expect(days(applyOp(data, extrasOp(data, 'g', { monthly: 4 })))).toBe('..........');
  });
  it('keeps the note and mood of that day, and is not a day that was coloured in', () => {
    const data = { ...with_(gym()), log: { '2027-01-05': { v: {}, note: 'ill', mood: 'Low' } } }, v = see(data);
    expect(v.log['2027-01-05']).toMatchObject({ note: 'ill', mood: 'Low' });
    expect(isColoured(v.habits, v.log, '2027-01-05')).toBe(false);
    expect(dayShare(v.habits, v.log, '2027-01-05')).toBe(0);
    expect(dayShare(v.habits, v.log, '2027-01-09')).toBeNull();
  });
});

describe('the start date', () => {
  it('can be moved, and only the days after it can be missed', () => {
    expect(days(with_(gym({ start: '2027-01-06' }), [2]))).toBe('.D...nnn..');
    expect(days(with_(gym({ start: '2027-01-20' })))).toBe('..........');
    expect(days(with_(gym({ start: '' })))).toBe('..........');
  });
  it('leaves the days before it out of the percentage', () => {
    const v = see(with_(gym({ start: '2027-01-06' }), [2, 6, 7]));
    expect(rate(v.habits[0]!, v.log, '2027-01-01', '2027-01-05', NOW)).toBe(1);
    expect(rate(v.habits[0]!, v.log, '2027-01-01', '2027-01-31', NOW)).toBeCloseTo(3 / 4);
    const later = see(with_(gym({ start: '2027-02-01' })));
    expect(rate(later.habits[0]!, later.log, '2027-01-01', '2027-01-31', NOW)).toBeNull();
    expect(streak(later.habits[0]!, later.log, NOW)).toMatchObject({ run: 0, best: 0 });
  });
  it('does not ask a goal for waterings from before it', () => {
    const goal: Goal = { id: 'x', name: 'Run', plant: 'mango', reward: '', period: 'own', repeat: false, start: '2027-01-01', end: '2027-01-28', habits: ['g'], steps: [] };
    expect(growth(goal, [gym()], {}, NOW).total).toBe(24);
    expect(growth(goal, [gym({ start: '2027-01-15' })], {}, NOW).total).toBe(12);
  });
});

describe('a streak', () => {
  const run = (done: number[], now = NOW) => { const v = see(with_(gym(), done), now); return streak(v.habits[0]!, v.log, now).run; };
  it('waits for yesterday, and is broken once two days were missed', () => {
    expect(run([1, 2, 3, 4, 5, 6, 7, 8])).toBe(8);
    expect(run([1, 2, 3, 4, 5, 6, 7, 8], '2027-01-11')).toBe(8);
    expect(run([1, 2, 3, 4, 5, 6, 7, 8], '2027-01-12')).toBe(0);
  });
  it('does not count yesterday in the percentage while it is open', () => {
    const v = see(with_(gym(), [1, 2, 3, 4, 5, 6, 7, 8]));
    expect(rate(v.habits[0]!, v.log, '2027-01-01', '2027-01-31', NOW)).toBe(1);
  });
});

describe('a week or month', () => {
  /* January 2027 starts on a Friday, so its first whole week is from the 4th to the 10th. */
  const weekly = (part: Partial<Habit> = {}) => gym({ goal: 3, start: '2027-01-04', ...part });
  const marks = (data: TrackerData, now: string) => Object.entries(see(data, now).log).flatMap(([d, day]) => [...(day.missed ?? [])].map(([, what]) => `${what} ${d}`)).sort();
  const streakOn = (data: TrackerData, now: string) => { const v = see(data, now); return streak(v.habits[0]!, v.log, now); };

  it('below its number counts as not done from Tuesday, with one mark on its last empty day', () => {
    const data = with_(weekly(), [5, 10]);
    expect(marks(data, '2027-01-10')).toEqual([]);
    expect(marks(data, '2027-01-11')).toEqual([]);
    expect(marks(data, '2027-01-12')).toEqual(['week 2027-01-09']);
    expect(marks(with_(weekly()), '2027-01-19')).toEqual(['week 2027-01-10', 'week 2027-01-17']);
  });
  it('is fine again when it is filled in later', () => {
    const data = with_(weekly(), [5, 10]);
    expect(marks(applyOp(data, { t: 'set', date: '2027-01-07', id: 'g', v: 'Partly' }), '2027-01-20')).toEqual(['week 2027-01-17']);
  });
  it('is not judged when the start date cut it short, or when resting left too few days', () => {
    expect(marks(with_(weekly({ start: '2027-01-05' })), '2027-01-12')).toEqual([]);
    const rest = { ...weekly(), key: [...weekly().key, { label: 'Rest', color: '#333333', kind: 'rest' as const }] };
    const days = Object.fromEntries([4, 5, 6, 7, 8].map(d => [`2027-01-0${d}`, { v: { g: 'Rest' } }]));
    expect(marks({ ...with_(rest), log: { ...days, '2027-01-09': { v: { g: 'Done' } }, '2027-01-10': { v: { g: 'Done' } } } }, '2027-01-12')).toEqual([]);
    expect(marks({ ...with_(rest), log: { ...days, '2027-01-09': { v: { g: 'Done' } } } }, '2027-01-12')).toEqual(['week 2027-01-10']);
  });
  it('of a month counts from the 2nd, also over the New Year', () => {
    const base = with_(gym({ start: '2026-12-01' })), data = applyOp(base, extrasOp(base, 'g', { monthly: 2 }));
    expect(marks(data, '2027-01-01')).toEqual([]);
    expect(marks(data, '2027-01-02')).toEqual(['month 2026-12-31']);
    const twice = ['2026-12-03', '2026-12-20'].reduce((d, date) => applyOp(d, { t: 'set', date, id: 'g', v: 'Done' }), data);
    expect(marks(twice, '2027-01-02')).toEqual([]);
    expect(marks(twice, '2027-02-02')).toEqual(['month 2027-01-31']);
  });
  it('over the New Year belongs to one week only', () => {
    expect(marks(with_(weekly({ start: '2026-12-28' })), '2027-01-05')).toEqual(['week 2027-01-03']);
  });
  it('does not break the streak while it can still be filled in', () => {
    const data = with_(weekly(), [4, 5, 6, 11]);
    expect(streakOn(data, '2027-01-18').run).toBe(1);
    expect(streakOn(data, '2027-01-19')).toMatchObject({ run: 0, best: 1 });
  });
  it('leaves the score of the day its mark is on alone', () => {
    const data = with_(weekly()), v = see(data, '2027-01-12');
    expect(mark(v.habits[0]!, v.log, '2027-01-10')).toMatchObject({ auto: 'week', label: 'Not done' });
    expect(dayShare(v.habits, v.log, '2027-01-10')).toBeNull();
  });
});
