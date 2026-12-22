import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { addDays, addMonths, monday } from '@/lib/dates';
import { rate, streak } from '@/lib/stats';
import type { TrackerData } from '@/lib/types';

const NOW = '2027-03-10'; // a Wednesday
const habit = (goal = 7, start = '2027-03-01') => ({ ...newHabit('Gym'), id: 'g', goal, start, key: [...newHabit().key, { label: 'Rest', color: '#000000', kind: 'rest' as const }] });
/** One letter per day from the start date: D done, P partly, N not done, R rest, . blank */
const log = (letters: string, start = '2027-03-01') => {
  const names: Record<string, string> = { D: 'Done', P: 'Partly', N: 'Not done', R: 'Rest' };
  const out: TrackerData['log'] = {};
  [...letters].forEach((c, i) => { if (names[c]) out[addDays(start, i)] = { v: { g: names[c] } }; });
  return out;
};

describe('dates', () => {
  it('crosses months, years and leap days', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(monday('2027-03-14')).toBe('2027-03-08');
  });
});

describe('daily streak', () => {
  it('counts done and partly, and a blank today does not break it', () => {
    expect(streak(habit(), log('NDDPDDDDD.'), NOW)).toMatchObject({ run: 8, best: 8, unit: 'day' });
  });
  it('is broken by a missed or blank day, and keeps the best', () => {
    expect(streak(habit(), log('DDDDN.DDDD'), NOW)).toMatchObject({ run: 4, best: 4 });
    expect(streak(habit(), log('DDDDDDNDDN'), NOW)).toMatchObject({ run: 0, best: 6 });
  });
  it('is not broken by a rest day', () => {
    expect(streak(habit(), log('DDDRDDDDDD'), NOW).run).toBe(9);
  });
  it('counts days marked before the start date', () => {
    expect(streak(habit(7, NOW), log('DDDDDDDDDD'), NOW).run).toBe(10);
  });
});

describe('weekly streak', () => {
  it('counts weeks that reached the goal, and the open week does not break it', () => {
    expect(streak(habit(3), log('DD.D....D.'), NOW)).toMatchObject({ run: 1, unit: 'week' });
    expect(streak(habit(3), log('DD.D...DDD'), NOW).run).toBe(2);
  });
  it('is broken by a finished week below the goal', () => {
    expect(streak(habit(3), log('DDD....D......D', '2027-02-22'), NOW)).toMatchObject({ run: 0, best: 1 });
  });
});

describe('rate', () => {
  it('counts partly as half and leaves out a blank today and rest days', () => {
    expect(rate(habit(), log('DDPPRN...'), '2027-03-01', '2027-03-06', NOW)).toBeCloseTo(3 / 5);
    expect(rate(habit(), log('DDDDDDDDD.'), '2027-03-01', '2027-03-31', NOW)).toBe(1);
  });
  it('is measured against the weekly goal and never passes 100%', () => {
    expect(rate(habit(5), log('DDDDD..'), '2027-03-01', '2027-03-07', NOW)).toBeCloseTo(1);
    expect(rate(habit(2), log('DDDDDDD'), '2027-03-01', '2027-03-07', NOW)).toBe(1);
  });
  it('is null before the habit started', () => {
    expect(rate(habit(), {}, '2027-02-01', '2027-02-28', NOW)).toBeNull();
  });
});
