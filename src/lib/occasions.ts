import { newId, plural } from './constants';
import { addDays, format, parse } from './dates';
import { GOALS_FROM, PLANS_FROM, isDate, list, noteOp, parseNote, text, type Json } from './notes';
import type { TrackerData } from './types';

/*
 * Plans for a date: a trip, a function, a birthday, a task. On screen they are called plans. In the code they are
 * occasions, because a Plan was already the list of goals. They are kept in the notes of old days: see notes.ts.
 */
export const KINDS = ['trip', 'function', 'birthday', 'task', 'other'] as const;
export type Kind = (typeof KINDS)[number];

/** When Google Calendar reminds you. */
export const REMINDERS = { hour: '1 hour before', eve: 'The evening before', three: '3 days before', week: '1 week before' } as const;
export type Reminder = keyof typeof REMINDERS;

export interface Todo {
  text: string;
  /** yyyy-mm-dd, once finished. For something that comes every year it only counts for that year. */
  done?: string;
}

export interface Occasion {
  id: string;
  kind: Kind;
  name: string;
  start: string;
  /** The last day. Always the same as the start for something that comes every year. */
  end: string;
  /** "18:30", or nothing for the whole day. */
  time: string;
  place: string;
  note: string;
  yearly: boolean;
  remind: Reminder[];
  todo: Todo[];
  /** Only for a task: the day it was finished. */
  done?: string;
  /** Only for something from the Next list, which is never saved as a plan: it can be done on any day until then. */
  by?: boolean;
}

/** What Google Calendar gets. Worked out here, so the script in the sheet does not have to change with the website. */
export interface CalendarEntry {
  id: string;
  title: string;
  start: string;
  /** The day after the last one, as calendars count. */
  end: string;
  time: string;
  place: string;
  text: string;
  yearly: boolean;
  /** Minutes before it starts. */
  remind: number[];
  /** Changes when it has to be sent again, although nothing else did. */
  again?: number;
}

export const readRemind = (x: unknown): Reminder[] => (Object.keys(REMINDERS) as Reminder[]).filter(r => list(x).includes(r));
export const readTodo = (x: unknown): Todo[] => list(x).flatMap(t => { const { text: name, done } = (t ?? {}) as Json; return text(name) ? [{ text: text(name), ...(isDate(done) ? { done } : {}) }] : []; });

export function readOccasion(x: unknown): Occasion | null {
  const o = (x ?? {}) as Json;
  if (!text(o.id) || !text(o.name) || !isDate(o.start)) return null;
  const yearly = o.yearly === true;
  return {
    id: text(o.id), name: text(o.name), kind: KINDS.find(k => k === o.kind) ?? 'other', start: o.start,
    end: !yearly && isDate(o.end) && o.end > o.start ? o.end : o.start, time: /^\d{2}:\d{2}$/.test(text(o.time)) ? text(o.time) : '',
    place: text(o.place), note: text(o.note), yearly,
    remind: readRemind(o.remind), todo: readTodo(o.todo),
    ...(isDate(o.done) ? { done: o.done } : {}),
  };
}

export function readOccasions(data: TrackerData): Occasion[] {
  const found = new Map<string, Occasion>();
  for (const date in data.log) {
    if (date < PLANS_FROM || date >= GOALS_FROM) continue;
    const o = readOccasion(parseNote(data.log[date]?.note).plan);
    if (o) found.set(o.id, o);
  }
  return [...found.values()].sort(byStart);
}
const byStart = (a: Occasion, b: Occasion) => (a.start + a.time + a.id < b.start + b.time + b.id ? -1 : 1);

/** Whose day it is. A wish from the Next list also has its id under "removed". */
export const ownerOf = (row: Json) => readOccasion(row.plan)?.id ?? text(row.removed);
export const occasionOp = (data: TrackerData, plan: Occasion, again?: number) => noteOp(data, plan.id, 'Plan', { plan, event: { ...entryOf(plan), ...(again ? { again } : {}) } }, PLANS_FROM, ownerOf);
export const removeOccasionOp = (data: TrackerData, id: string) => noteOp(data, id, 'Removed plan', { removed: id }, PLANS_FROM, ownerOf);

/** Tasks for one day, in the order they were written. There is no evening before for something that is due today. */
export const newTasks = (names: string[], day: string, now: string): Occasion[] => {
  const at = Date.now();
  return names.map((name, i) => ({ id: newId(at + i), kind: 'task', name, start: day, end: day, time: '', place: '', note: '', yearly: false, remind: day > now ? ['eve'] : [], todo: [] }));
};

/* ---------- dates ---------- */

export interface Span { start: string; end: string }
export const nights = (s: Span) => Math.round((parse(s.end).getTime() - parse(s.start).getTime()) / 864e5);

/** Its day in another year. 29 February becomes the 28th when there is none. */
function inYear(o: Occasion, year: number): Span {
  const leap = new Date(year, 1, 29).getMonth() === 1, day = `${year}${o.start.slice(4)}`, d = day.endsWith('-02-29') && !leap ? `${year}-02-28` : day;
  return { start: d, end: d };
}

/** Its days between two dates. */
export function occurrences(o: Occasion, from: string, to: string): Span[] {
  if (!o.yearly) return o.start <= to && o.end >= from ? [{ start: o.start, end: o.end }] : [];
  const out: Span[] = [];
  for (let y = Math.max(Number(o.start.slice(0, 4)), Number(from.slice(0, 4))); y <= Number(to.slice(0, 4)); y++) {
    const s = inYear(o, y);
    if (s.start <= to && s.end >= from) out.push(s);
  }
  return out;
}

/** This time or the next one. For something that is over: the last time. */
export function current(o: Occasion, now: string): Span {
  if (!o.yearly || o.start >= now) return { start: o.start, end: o.end };
  const year = Number(now.slice(0, 4)), s = inYear(o, year);
  return s.end >= now ? s : inYear(o, year + 1);
}

/** For something that comes every year, only what was finished since last time counts. */
export function isTicked(o: Occasion, t: Todo, now: string): boolean {
  if (!t.done || !o.yearly) return !!t.done;
  const next = current(o, now);
  return t.done > inYear(o, Number(next.start.slice(0, 4)) - 1).end;
}
export const tickTodo = (o: Occasion, i: number, now: string): Occasion => ({ ...o, todo: o.todo.map((t, j) => (j !== i ? t : isTicked(o, t, now) ? { text: t.text } : { text: t.text, done: now })) });
/** Finishes a task, or takes that back. One that comes every year is finished until the next time. */
export const isDone = (o: Occasion, now: string) => o.kind === 'task' && isTicked(o, { text: '', done: o.done }, now);
export function tickOccasion(o: Occasion, now: string): Occasion {
  const { done, ...rest } = o;
  return done && isDone(o, now) ? rest : { ...rest, done: now };
}

export type Stage = 'late' | 'now' | 'soon' | 'over';
/** Tasks stay until they are done, and the rest of that day. Everything else is over when its last day is. */
export function stageOf(o: Occasion, now: string): Stage {
  const { start, end } = current(o, now);
  if (start > now) return 'soon';
  if (end >= now || (o.kind === 'task' && o.done === now)) return 'now';
  return o.kind === 'task' && !o.done ? 'late' : 'over';
}

/** "in 12 days", "Tomorrow", "Day 2 of 5" */
export function countdown(s: Span, now: string): string {
  const to = nights({ start: now, end: s.start });
  if (s.end < now) return `${plural(nights({ start: s.end, end: now }), 'day')} ago`;
  if (to > 0) return to === 1 ? 'Tomorrow' : `in ${to} days`;
  return s.end > s.start ? `Day ${1 - to} of ${nights(s) + 1}` : 'Today';
}

/** How long there still is. For something with a last day it counts that day too. */
export function timeLeft(o: Occasion, s: Span, now: string): string {
  if (s.end < now && o.kind === 'task') return `${countdown(s, now).replace(' ago', '')} late`;
  if (!o.by) return countdown(s, now);
  const left = nights({ start: now, end: s.end });
  return left ? `${plural(left, 'day')} left` : 'Last day';
}

/** "6:30 pm" */
export function clock(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

/** "Fri 1 to Tue 5 January", with the year when it is not this one. */
export function dates(s: Span, now: string, time = ''): string {
  const year = s.end.slice(0, 4) === now.slice(0, 4) ? undefined : 'numeric', at = time ? `, ${clock(time)}` : '';
  const last = format(s.end, { weekday: 'short', day: 'numeric', month: 'long', year }).replace(',', '');
  if (s.end === s.start) return last + at;
  const same = s.start.slice(0, 7) === s.end.slice(0, 7);
  return `${format(s.start, { weekday: 'short', day: 'numeric', month: same ? undefined : 'long' }).replace(',', '')}${at} to ${last}`;
}

/* ---------- Google Calendar ---------- */

const EVENING = 18 * 60, MORNING = 9 * 60, DAY = 24 * 60;
/** How many minutes before the start each reminder is: at 6 pm the evening before, or at 9 am some days before. */
export function minutesBefore(o: Pick<Occasion, 'time' | 'start' | 'end' | 'remind'>): number[] {
  const [h = 0, m = 0] = o.time.split(':').map(Number), timed = !!o.time && o.start === o.end, into = timed ? h * 60 + m : 0;
  const before: Record<Reminder, number> = { hour: 60, eve: into + DAY - EVENING, three: into + 3 * DAY - MORNING, week: into + 7 * DAY - MORNING };
  return o.remind.filter(r => r !== 'hour' || timed).map(r => before[r]);
}

export function entryOf(o: Occasion): CalendarEntry {
  /* A yearly event on 29 February would only come every fourth year. */
  const start = o.yearly && o.start.endsWith('-02-29') ? addDays(o.start, -1) : o.start, long = o.end > o.start;
  const text = [o.by && 'This is the last day for it.', long && o.time && `Starts at ${clock(o.time)}.`, o.note, o.todo.length > 0 && `To do before:\n${o.todo.map(t => `• ${t.text}`).join('\n')}`].filter(Boolean).join('\n\n');
  return { id: o.id, title: o.name, start, end: addDays(long ? o.end : start, 1), time: long ? '' : o.time, place: o.place, text, yearly: o.yearly, remind: minutesBefore(o) };
}
