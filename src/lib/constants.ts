import type { Habit, KeyColor, Kind } from './types';
import { today } from './dates';

export const GREY = '#8FA7AD';

export const DEFAULT_KEY: KeyColor[] = [
  { label: 'Done', color: '#6FAF8B', kind: 'done' },
  { label: 'Partly', color: '#F2C14E', kind: 'partly' },
  { label: 'Not done', color: '#E07A5F', kind: 'missed' },
];

export const KIND_LABELS: Record<Kind, string> = {
  done: 'Counts as done',
  partly: 'Counts as half',
  missed: 'Counts as missed',
  rest: 'Rest day',
};

export const SWATCHES = ['#7FB4C9', '#B79AC8', '#F4B9A1', '#8FA7AD', '#C9D46A'];
export const MAX_COLORS = 5;

export const MOODS = [
  { label: 'Great', color: '#6FAF8B' },
  { label: 'Good', color: '#BCD48A' },
  { label: 'Okay', color: '#F2C14E' },
  { label: 'Low', color: '#F0A57E' },
  { label: 'Rough', color: '#E07A5F' },
];

export const IDEAS = [
  { group: 'Health', ideas: ['Gym', '10,000 steps', 'Drink 8 glasses of water', 'Sleep by 11 pm'] },
  { group: 'Mind', ideas: ['Read 10 pages', 'Meditate', 'Gratitude', 'No phone first hour'] },
  { group: 'Work and money', ideas: ['Deep work hour', 'Learn a skill', 'No-spend day', 'Plan tomorrow'] },
  { group: 'Home and people', ideas: ['Make the bed', 'Cook at home', 'Call family', 'Tidy 15 minutes'] },
  { group: 'Break a habit', ideas: ['No sugar', 'No junk food', 'No smoking', 'Less social media'] },
];

export const newId = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const newHabit = (name = ''): Habit => ({
  id: newId(), name, goal: 7, key: DEFAULT_KEY.map(k => ({ ...k })), why: '', reward: '', start: today(), archived: false,
});

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const percent = (r: number | null) => (r === null ? 'n/a' : `${Math.round(r * 100)}%`);
