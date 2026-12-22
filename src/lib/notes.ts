import { addDays } from './dates';
import type { Op, TrackerData } from './types';

/*
 * What the sheet has no column for is kept as text in the note of a day long before any habit, which every
 * version of the sheet's script saves and returns. So nobody has to change the script in their sheet.
 *
 * Everything has a day of its own. A device with an old copy can then only change what it edits, and never
 * writes over something that was added somewhere else in the meantime.
 */
/** Goals and habits have the days from here, and plans the ones before it. */
export const GOALS_FROM = '1980-01-01', PLANS_FROM = '1960-01-01';
const DAYS = 7000;

export type Json = Record<string, unknown>;
export const text = (v: unknown) => (typeof v === 'string' ? v : '');
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function parseNote(note = ''): Json {
  try { return (JSON.parse(note.slice(note.indexOf('{'))) ?? {}) as Json; } catch { return {}; }
}

/** The day that holds something: worked out from its id, so every device finds the same one, or the next free day. */
function dayOf(data: TrackerData, id: string, from: string, ownerOf: (row: Json) => string): string {
  let n = 7;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % DAYS;
  for (let date = addDays(from, n); ; date = addDays(date, 1)) {
    const note = data.log[date]?.note;
    if (!note) return date;
    const owner = ownerOf(parseNote(note));
    if (!owner || owner === id) return date;
  }
}

export const noteOp = (data: TrackerData, id: string, intro: string, row: object, from: string, ownerOf: (row: Json) => string): Op =>
  ({ t: 'day', date: dayOf(data, id, from, ownerOf), field: 'note', v: `${intro} (please change this on the website) ${JSON.stringify(row)}` });
