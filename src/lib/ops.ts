import type { Day, Op, TrackerData } from './types';

export const emptyData = (): TrackerData => ({ habits: [], log: {}, url: '' });

/** The one place where a change is made to the copy on screen. Returns new data and leaves the old one alone. */
export function applyOp(data: TrackerData, op: Op): TrackerData {
  if (op.t === 'set' || op.t === 'day') {
    const old = data.log[op.date];
    const day: Day = { ...old, v: { ...old?.v } };
    if (op.t === 'set') {
      if (op.v) day.v[op.id] = op.v;
      else delete day.v[op.id];
    } else if (op.v) day[op.field] = op.v;
    else delete day[op.field];
    return { ...data, log: { ...data.log, [op.date]: day } };
  }

  if (op.t === 'order') {
    const at = (id: string) => { const i = op.ids.indexOf(id); return i < 0 ? Infinity : i; };
    return { ...data, habits: [...data.habits].sort((a, b) => (at(a.id) === at(b.id) ? 0 : at(a.id) - at(b.id))) };
  }

  const habit = { ...op.habit, key: op.habit.key.map(({ label, color, kind }) => ({ label, color, kind })) };
  const exists = data.habits.some(h => h.id === habit.id);
  const habits = exists ? data.habits.map(h => (h.id === habit.id ? habit : h)) : [...data.habits, habit];

  /* Renaming a colour renames it on every day already logged. */
  const renames = new Map(op.habit.key.filter(k => k.was && k.was !== k.label).map(k => [k.was as string, k.label]));
  if (!renames.size) return { ...data, habits };
  const log = Object.fromEntries(Object.entries(data.log).map(([date, day]) => {
    const to = renames.get(day.v[habit.id] ?? '');
    return [date, to ? { ...day, v: { ...day.v, [habit.id]: to } } : day];
  }));
  return { ...data, habits, log };
}

const slot = (op: Op) => (op.t === 'set' ? `set|${op.date}|${op.id}` : op.t === 'day' ? `day|${op.date}|${op.field}` : '');

/** Adds a change to the waiting list. Only the newest value of a square or note is kept, except for those already being sent. */
export function enqueue(queue: Op[], op: Op, sending = 0): Op[] {
  const s = slot(op);
  return [...(s ? queue.filter((o, i) => i < sending || slot(o) !== s) : queue), op];
}
