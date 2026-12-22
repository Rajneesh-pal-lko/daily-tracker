import type { GoogleEvent } from './calendar';
import { addDays, format, monday, monthDays } from './dates';
import { current, nights, occurrences, stageOf, type Occasion, type Span } from './occasions';

/** Something on the calendar: a plan made here, or an event that is only in Google Calendar. */
export interface Item extends Span {
  key: string;
  title: string;
  time: string;
  plan?: Occasion;
  event?: GoogleEvent;
}

const ofPlan = (plan: Occasion, s: Span): Item => ({ ...s, key: `${plan.id} ${s.start}`, title: plan.name, time: plan.time, plan });
const ofEvent = (event: GoogleEvent, i: number): Item => ({ start: event.start, end: event.end, key: `event ${i} ${event.start}`, title: event.title || 'Busy', time: event.time, event });
/** By day. On the same day the long ones come first, then plans before other events, then by time. */
const inOrder = (a: Item, b: Item) => a.start.localeCompare(b.start) || nights(b) - nights(a) || Number(!!a.event) - Number(!!b.event) || a.time.localeCompare(b.time);

/** Everything on these days. */
export function between(plans: Occasion[], events: GoogleEvent[], from: string, to: string): Item[] {
  return [...plans.flatMap(p => occurrences(p, from, to).map(s => ofPlan(p, s))), ...events.map(ofEvent).filter(e => e.start <= to && e.end >= from)].sort(inOrder);
}

/** What is still to come, each thing once, and the plans that are over with the latest first. */
export function ahead(plans: Occasion[], events: GoogleEvent[], now: string): { next: Item[]; over: Item[] } {
  const items = plans.map(p => ({ item: ofPlan(p, current(p, now)), over: stageOf(p, now) === 'over' })), series = new Set<string>();
  const others = events.map(ofEvent).filter(e => e.end >= now).sort(inOrder).filter(e => {
    if (!e.event!.repeats) return true;
    const name = `${e.title} ${e.time}`, again = series.has(name);
    series.add(name);
    return !again;
  });
  return { next: [...items.filter(x => !x.over).map(x => x.item), ...others].sort(inOrder), over: items.filter(x => x.over).map(x => x.item).sort((a, b) => b.end.localeCompare(a.end)) };
}

/** Sorted under "Late", "Today", "Next 7 days" and then month by month. */
export function groups(items: Item[], now: string): { name: string; items: Item[] }[] {
  const out: { name: string; items: Item[] }[] = [], week = addDays(now, 7);
  for (const item of items) {
    const late = item.end < now && !(item.plan?.done === now);
    const name = late ? 'Late' : item.start <= now ? 'Today' : item.start <= week ? 'Next 7 days'
      : item.start.slice(0, 7) === now.slice(0, 7) ? `Later in ${format(item.start, { month: 'long' })}` : format(item.start, { month: 'long', year: item.start.slice(0, 4) === now.slice(0, 4) ? undefined : 'numeric' });
    const group = out.find(g => g.name === name);
    if (group) group.items.push(item); else if (late) out.unshift({ name, items: [item] }); else out.push({ name, items: [item] });
  }
  return out;
}

/** The weeks of a "yyyy-mm" month, from Monday, with the days around it. */
export function weeksOf(month: string): string[][] {
  const days = monthDays(month), weeks: string[][] = [];
  for (let d = monday(days[0]!); d <= days[days.length - 1]!; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return weeks;
}

/** The part of something that falls in one week, from column 0 to 6, and the line it is drawn on. */
export interface Bar { item: Item; from: number; to: number; line: number; starts: boolean; ends: boolean }

/** Gives everything in a week a line of its own for as long as it lasts. */
export function barsOf(items: Item[], week: string[]): Bar[] {
  const free: number[] = [], first = week[0]!, last = week[6]!;
  return items.filter(i => i.start <= last && i.end >= first).sort(inOrder).map(item => {
    const from = Math.max(0, week.indexOf(item.start)), to = item.end > last ? 6 : week.indexOf(item.end);
    let line = free.findIndex(f => f <= from);
    if (line < 0) line = free.length;
    free[line] = to + 1;
    return { item, from, to, line, starts: item.start >= first, ends: item.end <= last };
  });
}
