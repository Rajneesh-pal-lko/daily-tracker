import { addDays } from './dates';
import { list, parseNote, text, type Json } from './notes';
import { entryOf, type CalendarEntry, type Occasion } from './occasions';

/** One event in the person's own Google Calendar. */
export interface GoogleEvent {
  title: string;
  start: string;
  /** The last day. */
  end: string;
  /** "18:30", or nothing for the whole day. */
  time: string;
  place: string;
  /** One of a series, such as every week. */
  repeats: boolean;
  /** The plan it was made for, when it came from here. */
  plan: string;
}

/** What the script in the sheet says about Google Calendar. */
export interface CalendarInfo {
  /** Allowed and working. */
  on: boolean;
  /** Why not. */
  reason: string;
  /** The events are those between these days. */
  from: string;
  to: string;
  events: GoogleEvent[];
  /** Plan id to what Google Calendar got last. */
  sent: Record<string, string>;
}

/** The first version of the script that can do this. */
export const CALENDAR_SCRIPT = 2;

export function readCalendar(x: unknown): CalendarInfo {
  const c = (x ?? {}) as Json;
  return {
    on: c.on === true, reason: text(c.reason), from: text(c.from), to: text(c.to), sent: (c.sent ?? {}) as Record<string, string>,
    events: list(c.events).map(e => { const v = (e ?? {}) as Json; return { title: text(v.title), start: text(v.start), end: text(v.end) || text(v.start), time: text(v.time), place: text(v.place), repeats: v.repeats === true, plan: text(v.plan) }; }),
  };
}

/** A Google Calendar page with the plan filled in. The person still presses Save there. */
export function calendarLink(o: Occasion, page: string): string {
  const e = entryOf(o), day = (d: string) => d.replaceAll('-', ''), [h = 0, m = 0] = e.time.split(':').map(Number);
  const at = (min: number) => `${day(addDays(e.start, Math.floor(min / 1440)))}T${String(Math.floor(min / 60) % 24).padStart(2, '0')}${String(min % 60).padStart(2, '0')}00`;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: e.time ? `${at(h * 60 + m)}/${at(h * 60 + m + 60)}` : `${day(e.start)}/${day(e.end)}`, details: [e.text, page.split('#')[0]!].filter(Boolean).join('\n\n') });
  if (e.place) q.set('location', e.place);
  if (e.yearly) q.set('recur', 'RRULE:FREQ=YEARLY');
  return `https://calendar.google.com/calendar/render?${q}`;
}

export type InGoogle = /** It is there. */ 'yes' | /** Saved here, but Google has not got it, or it was deleted there. */ 'no';

export interface Combined {
  /** The plans, with the day and time from Google Calendar for those that were moved there. */
  occasions: Occasion[];
  /** Only filled when the script takes care of Google Calendar. */
  inGoogle: Map<string, InGoogle>;
  /** Everything else in Google Calendar. */
  others: GoogleEvent[];
}

const SAME = ['title', 'start', 'end', 'time'] as const;

/**
 * Puts the plans and Google Calendar together. Nothing is stored: a plan that was moved in Google Calendar shows
 * its new day everywhere, and saving the plan here again sends that day along.
 */
export function combine(occasions: Occasion[], info: CalendarInfo | null): Combined {
  const inGoogle = new Map<string, InGoogle>();
  if (!info?.on) return { occasions, inGoogle, others: [] };
  const own = new Set(occasions.map(o => o.id)), moved = occasions.map(o => {
    const entry = entryOf(o), sent = parseNote(info.sent[o.id]) as unknown as CalendarEntry;
    if (SAME.some(k => sent[k] !== entry[k])) { inGoogle.set(o.id, 'no'); return o; }
    const event = info.events.find(e => e.plan === o.id), visible = entry.end > info.from && entry.start <= info.to;
    inGoogle.set(o.id, event || o.yearly || !visible ? 'yes' : 'no');
    if (!event || o.yearly) return o;
    const long = event.end > event.start, wasLong = o.end > o.start;
    if (event.start === o.start && event.end === (wasLong ? o.end : o.start) && event.time === entry.time && event.title === o.name) return o;
    return { ...o, name: event.title || o.name, start: event.start, end: event.end, time: long && wasLong ? o.time : event.time };
  });
  return { occasions: moved, inGoogle, others: info.events.filter(e => !own.has(e.plan)) };
}
