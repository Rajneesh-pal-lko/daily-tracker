import { describe, expect, it } from 'vitest';
import { combine, readCalendar } from '@/lib/calendar';
import { newHabit } from '@/lib/constants';
import { GOALS_FROM, PLANS_FROM, parseNote } from '@/lib/notes';
import { entryOf, occasionOp, readOccasions, removeOccasionOp, timeLeft, tickOccasion, tickTodo, type Occasion } from '@/lib/occasions';
import { applyOp, emptyData } from '@/lib/ops';
import { goalOp, type Goal } from '@/lib/plan';
import type { Op, TrackerData } from '@/lib/types';
import { viewOf } from '@/lib/view';
import { asMoved, byTurn, guessKind, likelyGrowth, linesOf, newWish, newWishes, readWishes, tasksOf, tickStep, tickWish, timelines, wishOp, withTask, type Wish } from '@/lib/wishes';
import { fakeSheet } from '../support/fake-sheet';

const NOW = '2026-12-22';
const wish = (part: Partial<Wish> = {}): Wish => newWish('Learn payments', { id: 'w1', ...part });
const put = (...wishes: Wish[]) => wishes.reduce((d, w) => applyOp(d, wishOp(d, w)), emptyData());
const rowOf = (op: Op) => parseNote(op.t === 'day' ? op.v : '');

describe('adding to the Next list', () => {
  it('takes a whole list, without the numbers, and keeps its order', () => {
    expect(linesOf('1- Finish the course\n2- Learn how to add payments, complete working model.\r\n\n3. 15 min workout\n4) Call home\n• Buy shoes\n- [ ] Read\n10-minute walk\n1-Sort photos\n2.5 km swim'))
      .toEqual(['Finish the course', 'Learn how to add payments, complete working model.', '15 min workout', 'Call home', 'Buy shoes', 'Read', '10-minute walk', 'Sort photos', '2.5 km swim']);
    expect(linesOf('  \n- \n')).toEqual([]);
    expect(newWishes(['a', 'b', 'c'], '').sort(byTurn).map(w => w.name)).toEqual(['a', 'b', 'c']);
  });
  it('sees what kind it is from the words, and what it can become', () => {
    expect(['Learn to swim', 'Have to complete the certification', 'Buy new shoes', 'Trip to Ladakh', 'Go to the gym', 'Book a table'].map(guessKind)).toEqual(['learn', 'learn', 'get', 'visit', 'do', 'do']);
    const grows = (name: string) => likelyGrowth(newWish(name));
    expect(['15 min workout', 'Meditate every morning', 'Learn payments', 'Visit the sea'].map(grows)).toEqual(['habit', 'habit', 'goal', 'plan']);
  });
  it('offers the last day of a week or a month, each later than the one before', () => {
    const at = (now: string) => timelines(now).map(t => `${t.name} ${t.date}`);
    expect(at(NOW)).toEqual(['This week 2026-12-27', 'This month 2026-12-31', 'Next month 2027-01-31', 'In 3 months 2027-03-31']);
    expect(at('2026-12-27')).toEqual(['Next week 2027-01-03', 'Next month 2027-01-31', 'In 3 months 2027-03-31']);
    expect(at('2027-01-30')).toEqual(['Next week 2027-02-07', 'Next month 2027-02-28', 'In 3 months 2027-04-30']);
  });
  it('puts the starred ones first, then the newest', () => {
    expect([wish({ id: 'a' }), wish({ id: 'b' }), wish({ id: 'c', first: true })].sort(byTurn).map(w => w.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('the Next list in the sheet', () => {
  it('is read back the same, next to plans and goals, and stays out of the days', () => {
    const goal: Goal = { id: 'g1', name: 'Run', plant: 'mango', reward: '', period: 'month', repeat: false, start: NOW, end: NOW, habits: [], steps: [] };
    const plan: Occasion = { id: 'p1', kind: 'trip', name: 'Goa', start: '2026-12-30', end: '2027-01-03', time: '', place: '', note: '', yearly: false, remind: [], todo: [] };
    const many = Array.from({ length: 150 }, (_, i) => wish({ id: `w${i}`, name: `Thing ${i}`, note: 'a {b} "c"', ...(i % 2 ? { date: '2027-01-31', exact: i % 4 === 1, time: i % 4 === 1 ? '18:30' : '' } : {}), todo: [{ text: 'x', done: NOW }] }));
    let data = put(...many);
    data = applyOp(data, goalOp(data, goal));
    data = applyOp(data, occasionOp(data, plan));
    data = applyOp(data, removeOccasionOp(data, 'w7'));
    const view = viewOf(data, NOW);
    expect(view.wishes).toHaveLength(149);
    expect(view.wishes.find(w => w.id === 'w9')).toEqual(many[9]);
    expect(view.plan.goals).toEqual([goal]);
    expect(readOccasions(data)).toEqual([plan]);
    expect(view.occasions).toHaveLength(1 + 74);
    expect(view.log).toEqual({});
    expect(Object.keys(data.log).filter(d => d < GOALS_FROM).every(d => d >= PLANS_FROM)).toBe(true);
  });
  it('holds its day for older versions of the website, which only know "plan" and "removed"', () => {
    const row = rowOf(wishOp(emptyData(), wish()));
    expect(row).toMatchObject({ removed: 'w1', wish: { id: 'w1' } });
    expect(row.plan).toBeUndefined();
  });
  it('skips what makes no sense', () => {
    const data = put(wish()), date = Object.keys(data.log)[0]!, change = (part: object) => ({ ...data, log: { [date]: { v: {}, note: JSON.stringify({ wish: { id: 'w1', name: 'x', ...part } }) } } }) as TrackerData;
    expect(readWishes(change({ kind: 'fly', date: 'soon', exact: true, time: '18:30', todo: 'no', grew: { as: 'cloud', id: 'x' } }))).toEqual([{ id: 'w1', kind: 'do', name: 'x', note: '', date: '', exact: false, time: '', remind: [], todo: [] }]);
    expect(readWishes(change({ name: '' }))).toEqual([]);
  });
});

describe('something from the Next list with a date', () => {
  const by = wish({ date: '2027-01-31' }), on = wish({ date: '2027-01-31', exact: true, time: '18:30' });
  const task = (w: Wish) => tasksOf([w])[0]!;
  it('counts the days that are left', () => {
    const left = (w: Wish, now: string) => timeLeft(task(w), task(w), now);
    expect(['2027-01-01', '2027-01-30', '2027-01-31', '2027-02-01', '2027-02-03'].map(d => left(by, d))).toEqual(['30 days left', '1 day left', 'Last day', '1 day late', '3 days late']);
    expect(['2027-01-01', '2027-01-30', '2027-01-31'].map(d => left(on, d))).toEqual(['in 30 days', 'Tomorrow', 'Today']);
  });
  it('is a task on its day, and moves to the day it was finished', () => {
    expect(tasksOf([by, wish(), wish({ date: NOW, grew: { as: 'goal', id: 'g' } })])).toMatchObject([{ kind: 'task', start: '2027-01-31', by: true }]);
    expect(task(tickWish(by, NOW))).toMatchObject({ start: NOW, end: NOW, done: NOW });
    expect(entryOf(task(by)).text).toBe('This is the last day for it.');
  });
  it('can be ticked on the calendar, and taken back with its own date', () => {
    const steps = wish({ date: '2027-01-31', todo: [{ text: 'a' }, { text: 'b' }] });
    expect(withTask(steps, tickTodo(task(steps), 1, NOW))).toEqual(tickStep(steps, 1, NOW));
    const done = withTask(by, tickOccasion(task(by), NOW));
    expect(done).toEqual({ ...by, done: NOW });
    expect(withTask(done, tickOccasion(task(done), NOW))).toEqual(by);
    expect(tickWish(done, NOW)).toEqual(by);
  });
});

describe('something that became a goal, a habit or a plan', () => {
  const grown = wish({ date: '2027-01-31', grew: { as: 'habit', id: 'h1' } });
  it('is no longer waiting, and comes back when that is gone', () => {
    const data = put(grown), habit = { ...newHabit('Payments'), id: 'h1' }, view = (d: TrackerData) => viewOf(d, NOW);
    expect(view({ ...data, habits: [habit] })).toMatchObject({ wishes: [grown], occasions: [] });
    expect(view({ ...data, habits: [{ ...habit, archived: true }] }).wishes[0]!.grew).toBeUndefined();
    expect(view(data).occasions).toHaveLength(1);
  });
});

describe('the Next list in Google Calendar', () => {
  /** Sends changes to the sheet the way the website does. */
  const send = (sheet: ReturnType<typeof fakeSheet>, data: TrackerData, op: Op) => { sheet.post(JSON.stringify({ key: sheet.key(), fn: 'applyOps', ops: [op] })); return applyOp(data, op); };
  it('is there while it has a date and is not done, without another script', () => {
    const sheet = fakeSheet(), titles = () => sheet.calendar.events.map(e => e.title), dated = wish({ date: '2027-01-31' });
    let data = send(sheet, emptyData(), wishOp(emptyData(), wish()));
    expect(titles()).toEqual([]);
    data = send(sheet, data, wishOp(data, dated));
    expect(titles()).toEqual(['Learn payments']);
    expect(sheet.calendar.events[0]).toMatchObject({ allDay: true, reminders: [360] });
    data = send(sheet, data, wishOp(data, tickWish(dated, NOW)));
    expect(titles()).toEqual([]);
    data = send(sheet, data, wishOp(data, dated));
    expect(titles()).toEqual(['Learn payments']);
    data = send(sheet, data, wishOp(data, { ...dated, grew: { as: 'goal', id: 'g' } }));
    expect(titles()).toEqual([]);
    data = send(sheet, data, wishOp(data, dated));
    send(sheet, data, wishOp(data, wish()));
    expect(titles()).toEqual([]);
  });
  it('follows when it is moved there', () => {
    const w = wish({ date: '2027-01-20' }), task = tasksOf([w])[0]!, info = readCalendar({ on: true, from: NOW, to: '2028-01-01', events: [{ title: w.name, start: '2027-01-25', end: '2027-01-25', time: '', place: '', repeats: false, plan: 'w1' }], sent: { w1: JSON.stringify(entryOf(task)) } });
    const all = combine([task], info);
    expect(all.inGoogle.get('w1')).toBe('yes');
    expect(asMoved([w, wish({ id: 'w2' })], all.occasions)).toEqual([{ ...w, date: '2027-01-25' }, wish({ id: 'w2' })]);
  });
});
