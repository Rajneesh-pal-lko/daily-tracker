import { describe, expect, it } from 'vitest';
import { newHabit } from '@/lib/constants';
import { addDays, addMonths, monday } from '@/lib/dates';
import { dayShare, patterns, rate, soFar, streak } from '@/lib/stats';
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
  it('forgives one missed or blank day a week without counting it', () => {
    expect(streak(habit(), log('DDDDNDDDDD'), NOW)).toMatchObject({ run: 9, best: 9 });
    expect(streak(habit(), log('DD.DDDDDN.'), NOW)).toMatchObject({ run: 0, best: 7 });
    expect(streak(habit(), log('D.DDDDDDN.'), NOW)).toMatchObject({ run: 7, best: 7 });
  });
  it('is broken by a second miss within a week, and keeps the best', () => {
    expect(streak(habit(), log('DDDDN.DDDD'), NOW)).toMatchObject({ run: 4, best: 4 });
    expect(streak(habit(), log('DDDDDDNDDN'), NOW)).toMatchObject({ run: 0, best: 8 });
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

describe('monthly habit', () => {
  const twice = { ...habit(1, '2027-01-01'), monthly: 2 };
  it('has a streak in months that reached the number', () => {
    const days = { ...log('D...D', '2027-01-05'), ...log('D......D', '2027-02-10') };
    expect(streak(twice, days, NOW)).toMatchObject({ run: 2, best: 2, unit: 'month' });
    expect(streak(twice, log('D', '2027-02-10'), NOW)).toMatchObject({ run: 0 });
  });
  it('is measured against the days of its month', () => {
    expect(rate(twice, log('DD', '2027-02-10'), '2027-02-01', '2027-02-28', NOW)).toBeCloseTo(1);
    expect(rate(twice, log('D', '2027-02-10'), '2027-02-01', '2027-02-28', NOW)).toBeCloseTo(0.5);
    expect(soFar(twice, log('D', '2027-03-02'), NOW)).toBe('1 of 2 this month');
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

describe('all habits together', () => {
  const water = { ...habit(), id: 'w' }, gym = { ...habit(3), id: 'g' };
  const day = (v: Record<string, string>, mood?: string) => ({ [NOW]: { v, mood } });

  it('scores a day, leaving out rest days and unmarked habits that are not daily', () => {
    expect(dayShare([water, gym], {}, NOW)).toBeNull();
    expect(dayShare([water, gym], day({ w: 'Done' }), NOW)).toBe(1);
    expect(dayShare([water, gym], day({ g: 'Done' }), NOW)).toBe(0.5);
    expect(dayShare([water, gym], day({ w: 'Partly', g: 'Rest' }), NOW)).toBe(0.5);
    expect(dayShare([gym], day({ g: 'Rest' }), NOW)).toBe(1);
  });
  it('finds patterns only when there is enough to go on', () => {
    const data: TrackerData['log'] = {};
    for (let i = 1; i <= 42; i++) {
      const d = addDays(NOW, -i), sunday = new Date(`${d}T12:00`).getDay() === 0;
      data[d] = { v: { w: sunday ? 'Not done' : 'Done' }, mood: sunday ? 'Low' : 'Good' };
    }
    const found = patterns([water], data, NOW);
    expect(found.weekdays?.map(w => w.share)).toEqual([0, 1, 1, 1, 1, 1, 1]);
    expect(found.mood).toEqual({ good: 1, bad: 0 });
    expect(patterns([water], log('DDDDD'), NOW)).toEqual({ weekdays: null, mood: null });
  });
});
