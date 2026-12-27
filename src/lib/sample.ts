import { DEFAULT_KEY, MOODS } from './constants';
import { addDays, parse, today } from './dates';
import { padOp } from './pads';
import { occasionOp, type Occasion } from './occasions';
import { applyOp } from './ops';
import { extrasOp, goalOp, type Goal, type Period } from './plan';
import { spanOf } from './rounds';
import type { Plant } from './species';
import type { Day, Habit, KeyColor, TrackerData } from './types';
import { newWish, wishOp } from './wishes';

const DAYS = 355;
const GYM: KeyColor[] = [
  { label: 'Full workout', color: '#6FAF8B', kind: 'done' },
  { label: 'Short', color: '#F2C14E', kind: 'partly' },
  { label: 'Skipped', color: '#E07A5F', kind: 'missed' },
  { label: 'Rest', color: '#4DB2FF', kind: 'rest' },
];
const NOTES = [
  'Good session at the gym, felt strong on squats.',
  'Slept late and it showed. Phone goes in the other room tonight.',
  'Finished another book. Starting the next one tomorrow.',
  'Busy day but kept the water going.',
  'Long walk with family after dinner.',
  'Skipped sugar even with cake in the office.',
];

/** Made-up data for the "Try it with sample data" button. Nothing in it is saved. */
export function sampleData(now = today()): TrackerData {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = addDays(now, -DAYS);
  const make = (id: string, name: string, goal: number, chance: number, why = '', reward = '', key = DEFAULT_KEY) =>
    ({ habit: { id, name, goal, why, reward, key: key.map(k => ({ ...k })), start, archived: false } satisfies Habit, chance });
  const rows = [
    make('s1', 'Gym', 5, 0.68, 'More energy through the day', 'New running shoes', GYM),
    make('s2', 'Drink 8 glasses of water', 7, 0.8),
    make('s3', 'Read 10 pages', 7, 0.74, 'Finish 12 books this year', 'A new bookshelf'),
    make('s4', 'Sleep by 11 pm', 7, 0.55),
    make('s5', 'No sugar', 6, 0.7, '', 'Dinner out'),
    make('s6', 'Side project', 2, 0.3),
  ];

  const log: TrackerData['log'] = {};
  for (let i = 0; i <= DAYS; i++) {
    const date = addDays(start, i);
    const day: Day = { v: {} };
    rows.forEach(({ habit, chance }, j) => {
      if (date === now && j > 2) return;
      if (j === 0 && parse(date).getDay() === 0) { day.v[habit.id] = 'Rest'; return; }
      const r = random(), p = chance + (0.12 * i) / DAYS - 0.04;
      if (r > 0.985) return;
      day.v[habit.id] = habit.key[r < p ? 0 : r < p + 0.15 ? 1 : 2]!.label;
    });
    if (date < now) {
      day.mood = MOODS[Math.min(4, Math.floor(random() * random() * 6))]!.label;
      if (i % 9 === 4) day.note = NOTES[Math.floor(i / 9) % NOTES.length];
    }
    log[date] = day;
  }
  const goal = (id: string, name: string, plant: Plant, period: Period, from: number, days: number, habits: string[], steps: Goal['steps'] = [], reward = ''): Goal =>
    ({ id, name, plant, reward, period, repeat: false, start: addDays(now, -from), end: addDays(now, days - from - 1), habits, steps });
  /* One that starts again every day, week or month, and began some time ago. */
  const again = (id: string, name: string, plant: Plant, period: 'day' | 'week' | 'month', from: number, habits: string[], steps: Goal['steps'] = []): Goal =>
    ({ id, name, plant, reward: '', period, repeat: true, ...spanOf(period, addDays(now, -from)), habits, steps });
  const goals = [
    goal('g1', 'Read 12 books', 'mango', 'year', 330, 366, ['s3'], [{ text: 'Get a library card', done: addDays(now, -320) }], 'A new bookshelf'),
    goal('g2', 'Run 10 km', 'pine', 'own', 60, 120, ['s1', 's4'], [{ text: 'Buy running shoes', done: addDays(now, -50) }, { text: 'Sign up for a race' }], 'A weekend trip'),
    again('g3', 'Calm morning', 'tulip', 'day', 24, ['s2', 's3']),
    again('g4', 'Four workouts', 'jasmine', 'week', 60, ['s1']),
    again('g5', 'Launch my website', 'blossom', 'month', 75, ['s6'], [{ text: 'Show it to three friends' }]),
  ];
  const plan = (id: string, kind: Occasion['kind'], name: string, from: number, part: Partial<Occasion> = {}): Occasion =>
    ({ id, kind, name, start: addDays(now, from), end: addDays(now, from), time: '', place: '', note: '', yearly: false, remind: ['eve'], todo: [], ...part });
  const plans = [
    plan('p1', 'task', 'Renew the car insurance', 1),
    plan('p2', 'function', 'Rohan and Meera’s wedding', 4, { time: '18:30', place: 'Jaipur', todo: [{ text: 'Choose clothes', done: addDays(now, -2) }, { text: 'Buy a gift' }] }),
    plan('p3', 'trip', 'Trip to Goa', 9, { end: addDays(now, 13), place: 'Goa', note: 'Train at 6 am, coach B2', todo: [{ text: 'Book travel', done: addDays(now, -12) }, { text: 'Book a stay', done: addDays(now, -11) }, { text: 'Pack bags' }] }),
    plan('p4', 'birthday', 'Asha’s birthday', 22, { yearly: true, todo: [{ text: 'Order a cake' }] }),
    plan('p5', 'trip', 'Weekend in Rishikesh', -48, { end: addDays(now, -46) }),
  ];
  const wishes = [
    newWish('Finish the data course', { id: 'w9', date: addDays(now, 33), todo: [{ text: 'Watch the first part', done: addDays(now, -3) }, { text: 'Do the exercises' }, { text: 'Take the final test' }] }),
    newWish('Learn how to take payments on my website', { id: 'w8', first: true, note: 'A complete working model, with one test payment.' }),
    newWish('15 minute workout', { id: 'w7' }),
    newWish('Update my CV', { id: 'w6', date: addDays(now, 6) }),
    newWish('Buy a better desk chair', { id: 'w5' }),
    newWish('See the mountains in spring', { id: 'w4', kind: 'visit' }),
    newWish('Launch my website', { id: 'w3', grew: { as: 'goal', id: 'g5' } }),
    newWish('Learn to type without looking', { id: 'w2', done: addDays(now, -20) }),
  ];
  const data: TrackerData = { habits: rows.map(r => r.habit), log, url: '' };
  const planned = plans.reduce((d, p) => applyOp(d, occasionOp(d, p)), applyOp(data, extrasOp(data, 's6', { monthly: 8 })));
  const planted = goals.reduce((d, g) => applyOp(d, goalOp(d, g)), planned);
  const pads = [
    ['g2', 'My strategy:\nThree easy runs a week, and one long run on Sunday. Add 1 km every second week, never two weeks in a row.\n\nWhat could stop me:\nRain, so keep one indoor workout ready.'],
    ['w8', 'First steps:\n1. Read how test payments work\n2. Make one page with a Buy button\n3. Ask two friends to try it'],
    ['p3', 'Beach on the first day, old town on the second. Leave one day empty.'],
  ] as const;
  const listed = wishes.reduce((d, w) => applyOp(d, wishOp(d, w)), planted);
  return pads.reduce((d, [id, text]) => applyOp(d, padOp(d, id, text)), listed);
}
