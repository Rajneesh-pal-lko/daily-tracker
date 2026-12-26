import { newId } from './constants';
import { addDays, addMonths, monday, monthDays } from './dates';
import { GOALS_FROM, PLANS_FROM, isDate, noteOp, parseNote, text, type Json } from './notes';
import { entryOf, ownerOf, readRemind, readTodo, type Occasion, type Reminder, type Todo } from './occasions';
import type { Op, TrackerData } from './types';

/*
 * The Next list: what you want to learn, do or get, with or without a date. In the code they are wishes, because
 * "next" already means what comes after in many places. They are kept next to the plans: see notes.ts.
 */
export const WISH_KINDS = ['learn', 'do', 'get', 'visit'] as const;
export type WishKind = (typeof WISH_KINDS)[number];

/** What a wish can become when you start with it. */
export type GrownAs = 'goal' | 'habit' | 'plan';

export interface Wish {
  id: string;
  kind: WishKind;
  name: string;
  note: string;
  /** yyyy-mm-dd, or nothing for someday. */
  date: string;
  /** On that day. Otherwise it is the last day for it. */
  exact: boolean;
  /** "18:30". Only when it is on that day. */
  time: string;
  remind: Reminder[];
  /** Small steps to tick off. */
  todo: Todo[];
  /** Comes before the others, and shows on Today. */
  first?: boolean;
  /** The day it was finished. */
  done?: string;
  /** The goal, habit or plan it became. */
  grew?: { as: GrownAs; id: string };
}

export const MOST_LETTERS = 100;

function readWish(x: unknown): Wish | null {
  const w = (x ?? {}) as Json, grew = (w.grew ?? {}) as Json, as = (['goal', 'habit', 'plan'] as const).find(g => g === grew.as);
  if (!text(w.id) || !text(w.name)) return null;
  const date = isDate(w.date) ? w.date : '', exact = !!date && w.exact === true;
  return {
    id: text(w.id), kind: WISH_KINDS.find(k => k === w.kind) ?? 'do', name: text(w.name), note: text(w.note), date, exact,
    time: exact && /^\d{2}:\d{2}$/.test(text(w.time)) ? text(w.time) : '', remind: readRemind(w.remind), todo: readTodo(w.todo),
    ...(w.first === true ? { first: true } : {}), ...(isDate(w.done) ? { done: w.done } : {}), ...(as && text(grew.id) ? { grew: { as, id: text(grew.id) } } : {}),
  };
}

export function readWishes(data: TrackerData): Wish[] {
  const found = new Map<string, Wish>();
  for (const date in data.log) {
    if (date < PLANS_FROM || date >= GOALS_FROM) continue;
    const w = readWish(parseNote(data.log[date]?.note).wish);
    if (w) found.set(w.id, w);
  }
  return [...found.values()];
}

/** On the list and not finished. */
export const isOpen = (w: Wish) => !w.done && !w.grew;

/**
 * Its row also says "removed", with its own id. An older version of the website then knows that the day is taken,
 * and the script takes the event out of Google Calendar when there is none in the row: once it is done, has started
 * as something else, or has no date any more.
 */
export function wishOp(data: TrackerData, wish: Wish, again?: number): Op {
  const event = wish.date && isOpen(wish) ? { event: { ...entryOf(asTask(wish)), ...(again ? { again } : {}) } } : {};
  return noteOp(data, wish.id, 'Next', { wish, removed: wish.id, ...event }, PLANS_FROM, ownerOf);
}

/** A wish with a date, as the task it is on the calendar. One that is done moves to the day it was finished. */
function asTask(w: Wish): Occasion {
  const day = w.done ?? w.date;
  return { id: w.id, kind: 'task', name: w.name, start: day, end: day, time: w.time, place: '', note: w.note, yearly: false, remind: w.remind, todo: w.todo, ...(w.exact ? {} : { by: true }), ...(w.done ? { done: w.done } : {}) };
}
export const tasksOf = (wishes: Wish[]): Occasion[] => wishes.filter(w => w.date && !w.grew).map(asTask);

/** Takes over what was ticked or moved on the calendar. */
export function withTask(w: Wish, o: Occasion): Wish {
  const wish = { ...w, name: o.name, todo: o.todo, ...(w.done || o.done ? {} : { date: o.start, time: w.exact ? o.time : '' }) };
  delete wish.done;
  return o.done ? { ...wish, done: o.done } : wish;
}

/** Finishes it, or puts it back on the list. */
export function tickWish(w: Wish, now: string): Wish {
  const { done, ...rest } = w;
  return done ? rest : { ...rest, done: now };
}
export const tickStep = (w: Wish, i: number, now: string): Wish => ({ ...w, todo: w.todo.map((t, j) => (j !== i ? t : t.done ? { text: t.text } : { text: t.text, done: now })) });

/** The ones to do first on top, then the newest. Ids start with the time they were made. */
export const byTurn = (a: Wish, b: Wish) => Number(!!b.first) - Number(!!a.first) || (a.id < b.id ? 1 : -1);

/** With the day of those that were moved in Google Calendar. */
export const asMoved = (wishes: Wish[], all: Occasion[]): Wish[] => wishes.map(w => { const o = w.date && isOpen(w) ? all.find(x => x.id === w.id) : undefined; return o ? withTask(w, o) : w; });

/* ---------- adding ---------- */

export const newWish = (name: string, part: Partial<Wish> = {}): Wish => ({ id: newId(), kind: guessKind(name), name, note: '', date: '', exact: false, time: '', remind: ['eve'], todo: [], ...part });
/** One for each line, and the first line comes out on top. */
export const newWishes = (lines: string[], date: string): Wish[] => { const now = Date.now(); return lines.map((name, i) => newWish(name, { id: newId(now + lines.length - i), date })); };

/** Every line is one, without the number or the dot in front of it. The number in "15 min workout" or "10-minute walk" stays. */
export const linesOf = (pasted: string): string[] =>
  pasted.split(/\r?\n/).map(l => l.replace(/^\s*(?:\d{1,3}\s*(?:[.):]+(?=\D)|-+(?=\s|[A-Z]))\s*|[-*•–]\s+|\[[ xX]?\]\s*)+/, '').trim().slice(0, MOST_LETTERS)).filter(Boolean);

const WORDS: [WishKind, RegExp][] = [
  ['learn', /\b(learn(ing)?|study|course|certificat\w*|certified|exam|tutorial|understand|read(ing)?)\b/i],
  ['visit', /\b(visit|trip|travel|holiday|vacation|see the|go to (?!bed|sleep|the gym))\b/i],
  ['get', /\b(buy|get a|get an|get new|order|purchase|own a)\b/i],
];
/** What kind it is, from its words. */
export const guessKind = (name: string): WishKind => WORDS.find(([, words]) => words.test(name))?.[0] ?? 'do';

/** What it most likely becomes: something you do again and again is a habit. */
export function likelyGrowth(w: Pick<Wish, 'name' | 'kind'>): GrownAs {
  if (/\b(\d+\s*-?\s*(min|mins|minutes?|pages?|steps)|daily|every ?day|each day|every (morning|evening|night|week)|workout|exercise|gym|yoga|meditat\w*|walk|jog)\b/i.test(w.name)) return 'habit';
  return w.kind === 'visit' ? 'plan' : 'goal';
}

/** Dates to choose from. Each is the last day of its week or month, and later than the one before. */
export function timelines(now: string): { name: string; date: string }[] {
  const sunday = addDays(monday(now), 6), week = addDays(now, 1) < sunday ? { name: 'This week', date: sunday } : { name: 'Next week', date: addDays(sunday, 7) };
  const end = (months: number) => monthDays(addMonths(now.slice(0, 7), months)).at(-1)!;
  const all = [week, { name: 'This month', date: end(0) }, { name: 'Next month', date: end(1) }, { name: 'In 3 months', date: end(3) }];
  return all.filter((t, i) => i === 0 || t.date > all[0]!.date);
}
