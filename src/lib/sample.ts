import { DEFAULT_KEY, MOODS } from './constants';
import { addDays, parse, today } from './dates';
import type { Day, Habit, KeyColor, TrackerData } from './types';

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
    make('s6', 'Side project', 4, 0.5),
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
  return { habits: rows.map(r => r.habit), log, url: '' };
}
