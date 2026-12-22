import { describe, expect, it } from 'vitest';
import { ahead, barsOf, between, groups, weeksOf } from '@/lib/agenda';
import type { GoogleEvent } from '@/lib/calendar';
import type { Occasion } from '@/lib/occasions';

const NOW = '2026-12-22';
const plan = (id: string, start: string, end = start, part: Partial<Occasion> = {}): Occasion => ({ id, kind: 'trip', name: id, start, end, time: '', place: '', note: '', yearly: false, remind: [], todo: [], ...part });
const event = (title: string, start: string, part: Partial<GoogleEvent> = {}): GoogleEvent => ({ title, start, end: start, time: '10:00', place: '', repeats: false, plan: '', ...part });
const names = (items: { title: string }[]) => items.map(i => i.title);

const goa = plan('Goa', '2026-12-30', '2027-01-03'), wedding = plan('Wedding', '2026-12-30', '2026-12-30', { kind: 'function', time: '18:30' });
const asha = plan('Asha', '1990-01-05', '1990-01-05', { kind: 'birthday', yearly: true });
const fee = plan('Fee', '2026-12-20', '2026-12-20', { kind: 'task' }), diwali = plan('Diwali', '2026-11-08');

describe('what is on when', () => {
  it('finds everything on some days, the long ones first and then by time', () => {
    const events = [event('Dentist', '2026-12-30'), event('', '2027-01-02')];
    expect(names(between([wedding, goa, asha], events, '2026-12-30', '2026-12-30'))).toEqual(['Goa', 'Wedding', 'Dentist']);
    expect(names(between([wedding, goa, asha], events, '2027-01-02', '2027-01-31'))).toEqual(['Goa', 'Busy', 'Asha']);
  });
  it('lists what comes next once, with the next time of something that repeats', () => {
    const weekly = ['2026-12-23', '2026-12-30', '2027-01-06'].map(d => event('Standup', d, { repeats: true }));
    const { next, over } = ahead([goa, asha, fee, diwali], [...weekly, event('Old', '2026-12-21')], NOW);
    expect(next.map(i => [i.title, i.start])).toEqual([['Fee', '2026-12-20'], ['Standup', '2026-12-23'], ['Goa', '2026-12-30'], ['Asha', '2027-01-05']]);
    expect(names(over)).toEqual(['Diwali']);
  });
  it('sorts it under late, today, this week and the months', () => {
    const { next } = ahead([goa, asha, fee, plan('Party', NOW), plan('Shop', '2026-12-29'), plan('On the way', '2026-12-20', '2026-12-24')], [], NOW);
    expect(groups(next, NOW).map(g => [g.name, names(g.items)])).toEqual([
      ['Late', ['Fee']], ['Today', ['On the way', 'Party']], ['Next 7 days', ['Shop']], ['Later in December', ['Goa']], ['January 2027', ['Asha']],
    ]);
  });
  it('keeps a late task that was finished today under today', () => {
    expect(groups(ahead([{ ...fee, done: NOW }], [], NOW).next, NOW).map(g => g.name)).toEqual(['Today']);
  });
});

describe('the calendar', () => {
  it('has whole weeks from Monday', () => {
    const weeks = weeksOf('2027-01');
    expect([weeks.length, weeks[0]![0], weeks[4]![6]]).toEqual([5, '2026-12-28', '2027-01-31']);
    expect(weeksOf('2027-02')).toHaveLength(4);
  });
  it('draws a trip through two weeks and never two things on the same line', () => {
    const items = between([goa, wedding, plan('Long', '2026-12-31', '2027-01-06'), plan('Shop', '2026-12-28')], [], '2026-12-28', '2027-01-10');
    const [first, second] = weeksOf('2027-01').slice(0, 2).map(w => barsOf(items, w).map(b => [b.item.title, b.from, b.to, b.line, b.starts, b.ends]));
    expect(first).toEqual([['Shop', 0, 0, 0, true, true], ['Goa', 2, 6, 0, true, true], ['Wedding', 2, 2, 1, true, true], ['Long', 3, 6, 1, true, false]]);
    expect(second).toEqual([['Long', 0, 2, 0, false, true]]);
  });
});
