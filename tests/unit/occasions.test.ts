import { describe, expect, it } from 'vitest';
import { calendarLink, combine, readCalendar } from '@/lib/calendar';
import { emptyData, applyOp } from '@/lib/ops';
import { countdown, current, dates, entryOf, isDone, minutesBefore, newTasks, occasionOp, occurrences, readOccasions, removeOccasionOp, stageOf, tickOccasion, tickTodo, isTicked, type Occasion } from '@/lib/occasions';
import { goalOp, type Goal } from '@/lib/plan';
import { viewOf } from '@/lib/view';
import type { Op } from '@/lib/types';
import { at } from '../support/fake-calendar';
import { fakeSheet } from '../support/fake-sheet';

const NOW = '2026-12-22';
const plan = (part: Partial<Occasion> = {}): Occasion => ({ id: 'p1', kind: 'trip', name: 'Goa', start: '2026-12-30', end: '2027-01-03', time: '', place: '', note: '', yearly: false, remind: ['eve'], todo: [], ...part });
const oneDay = (part: Partial<Occasion> = {}) => plan({ kind: 'function', name: 'Wedding', start: '2027-01-05', end: '2027-01-05', time: '18:30', ...part });
const birthday = (part: Partial<Occasion> = {}) => plan({ kind: 'birthday', name: 'Asha', start: '1990-01-05', end: '1990-01-05', yearly: true, ...part });

describe('plans for a date', () => {
  it('count down, also over the New Year and while a trip is on', () => {
    expect(countdown(current(plan(), NOW), NOW)).toBe('in 8 days');
    expect(['2026-12-29', '2026-12-30', '2027-01-03', '2027-01-04'].map(d => countdown(current(plan(), d), d))).toEqual(['Tomorrow', 'Day 1 of 5', 'Day 5 of 5', '1 day ago']);
    expect(['2026-12-29', '2027-01-03', '2027-01-04'].map(d => stageOf(plan(), d))).toEqual(['soon', 'now', 'over']);
  });
  it('say when in plain words', () => {
    expect(dates(plan(), NOW)).toBe('Wed 30 December to Sun 3 January 2027');
    expect(dates(oneDay(), '2027-01-01', '18:30')).toBe('Tue 5 January, 6:30 pm');
    expect(dates({ start: '2027-01-05', end: '2027-01-08' }, '2027-01-01', '00:05')).toBe('Tue 5, 12:05 am to Fri 8 January');
  });
  it('come back every year, and on 28 February when there is no 29th', () => {
    expect(current(birthday(), NOW).start).toBe('2027-01-05');
    expect(current(birthday(), '2027-01-05').start).toBe('2027-01-05');
    expect(current(birthday(), '2027-01-06').start).toBe('2028-01-05');
    const leap = birthday({ start: '2024-02-29', end: '2024-02-29' });
    expect(occurrences(leap, '2024-01-01', '2028-12-31').map(s => s.start)).toEqual(['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
    expect(occurrences(plan(), '2027-01-01', '2027-01-31')).toHaveLength(1);
    expect(occurrences(plan(), '2027-01-04', '2027-01-31')).toHaveLength(0);
  });
  it('keep a task until it is done, and that day', () => {
    const task = plan({ kind: 'task', name: 'Pay the fee', start: '2026-12-20', end: '2026-12-20' });
    expect(stageOf(task, NOW)).toBe('late');
    const done = tickOccasion(task, NOW);
    expect([stageOf(done, NOW), stageOf(done, '2026-12-23')]).toEqual(['now', 'over']);
    expect(tickOccasion(done, NOW)).toEqual(task);
  });
  it('start the list of something yearly again after its day', () => {
    const b = tickTodo(birthday({ todo: [{ text: 'Buy a gift' }] }), 0, '2027-01-02');
    expect([isTicked(b, b.todo[0]!, '2027-01-05'), isTicked(b, b.todo[0]!, '2027-01-06')]).toEqual([true, false]);
    const yearlyTask = tickOccasion(birthday({ kind: 'task' }), '2027-01-05');
    expect([isDone(yearlyTask, '2027-01-05'), isDone(yearlyTask, '2027-01-06')]).toEqual([true, false]);
  });
  it('remind at 6 pm the evening before, or at 9 am some days before', () => {
    expect(minutesBefore(plan({ remind: ['hour', 'eve', 'three', 'week'] }))).toEqual([360, 3780, 9540]);
    expect(minutesBefore(oneDay({ remind: ['hour', 'eve'] }))).toEqual([60, 18 * 60 + 30 + 360]);
    expect(Math.max(...minutesBefore(oneDay({ time: '23:59', remind: ['week'] })))).toBeLessThan(40320);
  });
  it('are read and written without touching the goals, and stay out of the days', () => {
    const goal: Goal = { id: 'g1', name: 'Run', plant: 'mango', reward: '', period: 'month', repeat: false, start: NOW, end: NOW, habits: [], steps: [] };
    const many = Array.from({ length: 60 }, (_, i) => plan({ id: `p${i}`, name: `Plan ${i}`, todo: [{ text: 'a {b}', done: NOW }] }));
    let data = applyOp(emptyData(), goalOp(emptyData(), goal));
    for (const p of many) data = applyOp(data, occasionOp(data, p));
    data = applyOp(data, removeOccasionOp(data, 'p7'));
    const view = viewOf(data, NOW);
    expect(view.occasions).toHaveLength(59);
    expect(view.occasions.find(o => o.id === 'p8')).toEqual(many[8]);
    expect(view.plan.goals).toEqual([goal]);
    expect(view.log).toEqual({});
    expect(Object.keys(data.log).every(d => (d >= '1960-01-01' && d < '1980-01-01') || d >= '1980-01-01')).toBe(true);
  });
  it('fill in a Google Calendar page', () => {
    const q = (o: Occasion) => Object.fromEntries(new URL(calendarLink(o, 'https://site.example/#plans')).searchParams);
    expect(q(plan({ place: 'Goa & beach', todo: [{ text: 'Tickets' }] }))).toMatchObject({ action: 'TEMPLATE', text: 'Goa', dates: '20261230/20270104', location: 'Goa & beach', details: 'To do before:\n• Tickets\n\nhttps://site.example/' });
    expect(q(oneDay({ time: '23:30' }))).toMatchObject({ dates: '20270105T233000/20270106T003000' });
    expect(q(birthday())).toMatchObject({ dates: '19900105/19900106', recur: 'RRULE:FREQ=YEARLY' });
  });
});

describe('tasks for a day', () => {
  it('keep the order they were written in, and remind only when there still is an evening before', () => {
    const [a, b] = newTasks(['b', 'a'], '2026-12-23', '2026-12-22');
    expect(a).toMatchObject({ kind: 'task', name: 'b', start: '2026-12-23', end: '2026-12-23', remind: ['eve'] });
    expect(a!.id < b!.id).toBe(true);
    expect(newTasks(['x'], '2026-12-22', '2026-12-22')[0]!.remind).toEqual([]);
  });
});

describe('plans in the sheet and in Google Calendar', () => {
  const start = (file?: string) => {
    const sheet = fakeSheet(file), load = () => sheet.send('getData');
    const save = (o: Occasion, again?: number) => { const op = occasionOp(load(), o, again); sheet.send('applyOps', [op]); return op; };
    const info = () => readCalendar(sheet.send('calendar'));
    return { sheet, load, save, info, calendar: sheet.calendar, remove: (id: string) => sheet.send('applyOps', [removeOccasionOp(load(), id)]) };
  };

  it('are kept by the first version of the script too', () => {
    const { load, save, remove, calendar, sheet } = start('tests/support/old/Code-1.gs');
    save(plan()); save(birthday({ id: 'p2' })); remove('p1');
    expect(readOccasions(load())).toEqual([birthday({ id: 'p2' })]);
    expect(load().script).toBeUndefined();
    expect(sheet.send('calendar').error).toBe('Unknown request.');
    expect(calendar.events).toEqual([]);
  });
  it('get one event, however often it is sent, with the right days and reminders', () => {
    const { save, sheet, calendar, load } = start(), op = save(plan({ place: 'Goa', note: 'Beach' }));
    sheet.send('applyOps', [op, op]);
    sheet.setup();
    expect(load().script).toBe(2);
    expect(calendar.events).toHaveLength(1);
    expect(calendar.events[0]).toMatchObject({ title: 'Goa', location: 'Goa', description: 'Beach', allDay: true, start: at('2026-12-30'), end: at('2027-01-04'), reminders: [360] });
  });
  it('change, move and delete that event', () => {
    const { save, calendar, remove } = start();
    save(oneDay());
    const [event] = calendar.events;
    expect(event).toMatchObject({ start: at('2027-01-05 18:30'), end: at('2027-01-05 19:30'), allDay: false });
    event!.description = 'Written in Google';
    save(oneDay({ time: '20:00', name: 'Reception', remind: [] }));
    expect(calendar.events).toEqual([event]);
    expect(event).toMatchObject({ title: 'Reception', start: at('2027-01-05 20:00'), description: 'Written in Google', reminders: [] });
    save(oneDay({ time: '', end: '2027-01-06' }));
    expect(event).toMatchObject({ allDay: true, end: at('2027-01-07') });
    remove('p1'); remove('p1');
    expect(calendar.events).toEqual([]);
  });
  it('ticking something off does not bother Google Calendar', () => {
    const { save, calendar } = start(), o = plan({ todo: [{ text: 'Tickets' }] });
    save(o);
    const event = { ...calendar.events[0] };
    save(tickTodo(o, 0, NOW));
    expect(calendar.events[0]).toMatchObject(event);
  });
  it('turn into a yearly event and back', () => {
    const { save, calendar } = start();
    save(oneDay({ time: '' }));
    save(oneDay({ time: '', yearly: true }));
    expect(calendar.events.map(e => e.yearly)).toEqual([true]);
    save(oneDay({ time: '', yearly: true, name: 'Anniversary' }));
    expect(calendar.events.map(e => [e.yearly, e.title])).toEqual([[true, 'Anniversary']]);
    save(oneDay());
    expect(calendar.events.map(e => [e.yearly, e.allDay])).toEqual([[false, false]]);
  });
  it('are saved although Google Calendar was not allowed, and get there once it is', () => {
    const { save, calendar, load, info, sheet } = start();
    calendar.allowed = false;
    sheet.setup();
    expect(() => save(plan())).not.toThrow();
    expect(readOccasions(load())).toHaveLength(1);
    expect(info()).toMatchObject({ on: false, reason: expect.stringContaining('permission') });
    calendar.allowed = true;
    expect(calendar.events).toEqual([]);
    sheet.setup();
    expect(calendar.events).toHaveLength(1);
  });
  it('do not slow down or fail the habits when nothing about a plan changed', () => {
    const { sheet, calendar } = start();
    sheet.send('applyOps', [{ t: 'day', date: '2027-01-05', field: 'note', v: 'Dear diary {"event":{"id":"x"}}' }, { t: 'day', date: '1985-01-05', field: 'note', v: 'Goal {"goal":{}}' }]);
    sheet.send('getData');
    expect(calendar.calls).toBe(0);
  });

  /* The real clock decides which months the script reads, so these plans are near today. */
  const today = new Date(Date.now() + 19_800_000).toISOString().slice(0, 10), soon = (n: number) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
  const near = (part: Partial<Occasion> = {}) => plan({ start: soon(10), end: soon(12), ...part });
  const seen = ({ load, info }: Pick<ReturnType<typeof start>, 'load' | 'info'>) => combine(readOccasions(load()), info());

  it('follow a change that was made in Google Calendar', () => {
    const s = start();
    s.save(near()); s.save(near({ id: 'p2', name: 'Dinner', kind: 'function', end: soon(10), time: '19:00' }));
    expect(seen(s).occasions).toEqual(readOccasions(s.load()));
    expect([...seen(s).inGoogle.values()]).toEqual(['yes', 'yes']);
    const [trip, dinner] = s.calendar.events;
    trip!.setAllDayDates(at(soon(20)), at(soon(23))); trip!.setTitle('Goa and Gokarna');
    dinner!.setTime(at(`${soon(11)} 20:15`), at(`${soon(11)} 22:00`));
    const moved = seen(s).occasions;
    expect(moved.find(o => o.id === 'p1')).toEqual(near({ start: soon(20), end: soon(22), name: 'Goa and Gokarna' }));
    expect(moved.find(o => o.id === 'p2')).toMatchObject({ start: soon(11), end: soon(11), time: '20:15' });
    /* Saving it here again keeps the new days on both sides. */
    s.save({ ...moved.find(o => o.id === 'p1')!, note: 'Pack light' });
    expect(trip).toMatchObject({ start: at(soon(20)), end: at(soon(23)), description: 'Pack light' });
    expect(seen(s).occasions.find(o => o.id === 'p1')).toMatchObject({ start: soon(20), note: 'Pack light' });
  });
  it('never go back to an old day while a change is on its way', () => {
    const s = start();
    s.save(near());
    const before = s.info(), changed = near({ start: soon(30), end: soon(31) });
    expect(combine([changed], before)).toMatchObject({ occasions: [changed], inGoogle: new Map([['p1', 'no']]) });
  });
  it('can be sent again after the event was deleted in Google Calendar', () => {
    const s = start();
    s.save(near());
    s.calendar.events[0]!.deleteEvent();
    expect(seen(s).inGoogle.get('p1')).toBe('no');
    s.save(near());
    expect(s.calendar.events).toEqual([]);
    s.save(near(), 1);
    expect(s.calendar.events).toHaveLength(1);
    expect(seen(s).inGoogle.get('p1')).toBe('yes');
  });
  it('show the other events, but not the declined ones or the plans twice', () => {
    const s = start();
    s.save(near());
    s.calendar.createEvent('Dentist', at(`${soon(3)} 10:00`), at(`${soon(3)} 11:00`), { location: 'Clinic' });
    s.calendar.createEvent('Overnight bus', at(`${soon(4)} 22:00`), at(`${soon(5)} 06:00`));
    s.calendar.createAllDayEvent('Holiday', at(soon(5)), at(soon(6)));
    s.calendar.createEvent('Declined', at(`${soon(3)} 10:00`), at(`${soon(3)} 11:00`)).status = 'NO';
    expect(seen(s).others).toEqual([
      { title: 'Dentist', start: soon(3), end: soon(3), time: '10:00', place: 'Clinic', repeats: false, plan: '' },
      { title: 'Overnight bus', start: soon(4), end: soon(5), time: '22:00', place: '', repeats: false, plan: '' },
      { title: 'Holiday', start: soon(5), end: soon(5), time: '', place: '', repeats: false, plan: '' },
    ]);
  });
  it('are not lost or doubled by two devices, or by saving again after a lost answer', () => {
    const s = start(), old = s.load() as ReturnType<typeof emptyData>;
    const ops: Op[] = [occasionOp(old, near()), occasionOp(old, near({ id: 'other', name: 'From the phone' }))];
    s.sheet.send('applyOps', [ops[0]]); s.sheet.send('applyOps', [ops[1]]); s.sheet.send('applyOps', ops);
    expect(readOccasions(s.load()).map(o => o.name).sort()).toEqual(['From the phone', 'Goa']);
    expect(s.calendar.events).toHaveLength(2);
  });
  it('sends what fits a calendar', () => {
    expect(entryOf(plan({ time: '06:15', note: 'Train' }))).toEqual({ id: 'p1', title: 'Goa', start: '2026-12-30', end: '2027-01-04', time: '', place: '', text: 'Starts at 6:15 am.\n\nTrain', yearly: false, remind: [360] });
    expect(entryOf(birthday({ start: '2024-02-29', end: '2024-02-29' }))).toMatchObject({ start: '2024-02-28', end: '2024-02-29' });
  });
});
