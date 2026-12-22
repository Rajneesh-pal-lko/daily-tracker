/* A small in-memory stand-in for CalendarApp, in Indian time. */
const ZONE = 19_800_000, DAY = 86_400_000;
const midnight = (d: Date) => new Date(Math.floor((d.getTime() + ZONE) / DAY) * DAY - ZONE);

interface More { description?: string; location?: string }

export class FakeEvent {
  reminders: number[] = [30];
  description: string;
  location: string;
  status = 'OWNER';
  constructor(private calendar: FakeCalendar, public id: string, public title: string, public start: Date, public end: Date, public allDay: boolean, public yearly: boolean, more: More = {}) {
    this.description = more.description ?? '';
    this.location = more.location ?? '';
  }
  getId() { return this.id; }
  getTitle() { return this.title; }
  getLocation() { return this.location; }
  getStartTime() { return this.start; }
  getEndTime() { return this.end; }
  getMyStatus() { return this.status; }
  isAllDayEvent() { return this.allDay; }
  isRecurringEvent() { return this.yearly; }
  private whole(d: Date) { if (!this.allDay) throw new Error('This is not an all-day event'); return d; }
  getAllDayStartDate() { return this.whole(this.start); }
  getAllDayEndDate() { return this.whole(this.end); }
  setTitle(v: string) { this.title = v; }
  setLocation(v: string) { this.location = v; }
  setDescription(v: string) { this.description = v; }
  setTime(a: Date, b: Date) { this.start = a; this.end = b; this.allDay = false; }
  setAllDayDates(a: Date, b: Date) { if (b <= a) throw new Error('An event has to end after it starts'); this.start = midnight(a); this.end = midnight(b); this.allDay = true; }
  removeAllReminders() { this.reminders = []; }
  addPopupReminder(m: number) { if (m < 5 || m > 40320) throw new Error('Bad reminder'); this.reminders.push(m); }
  deleteEvent() { this.calendar.remove(this.id); }
  getEventSeries() { return { deleteEventSeries: () => this.calendar.remove(this.id) }; }
}

export class FakeCalendar {
  events: FakeEvent[] = [];
  /** Google still finds these by their ID. */
  private gone: FakeEvent[] = [];
  /** How often something was asked of the calendar. */
  calls = 0;
  allowed = true;
  private n = 0;

  remove(id: string) { this.gone.push(...this.events.filter(e => e.id === id)); this.events = this.events.filter(e => e.id !== id); }
  add(title: string, start: Date, end: Date, allDay: boolean, yearly = false, more?: More) {
    const e = new FakeEvent(this, `e${++this.n}@google.com`, title, start, end, allDay, yearly, more);
    this.events.push(e);
    return e;
  }

  getTimeZone() { return 'Asia/Kolkata'; }
  getEventById(id: string) { return [...this.events, ...this.gone].find(e => e.id === id) ?? null; }
  getEvents(from: Date, to: Date) {
    const out: FakeEvent[] = [];
    for (const e of this.events) for (let y = 0; y <= (e.yearly ? 40 : 0); y++) {
      const shift = (d: Date) => { const x = new Date(d.getTime() + ZONE); x.setUTCFullYear(x.getUTCFullYear() + y); return new Date(x.getTime() - ZONE); };
      const one = Object.assign(Object.create(FakeEvent.prototype) as FakeEvent, e, { start: shift(e.start), end: shift(e.end) });
      if (one.start < to && one.end > from) out.push(one);
    }
    return out.sort((a, b) => a.start.getTime() - b.start.getTime());
  }
  createEvent(title: string, a: Date, b: Date, more?: More) { return this.add(title, a, b, false, false, more); }
  createEventSeries(title: string, a: Date, b: Date, _: unknown, more?: More) { return this.add(title, a, b, false, true, more); }
  createAllDayEvent(title: string, a: Date, b: Date, more?: More) { const e = this.add(title, a, b, true, false, more); e.setAllDayDates(a, b); return e; }
  createAllDayEventSeries(title: string, a: Date, _: unknown, more?: More) { const e = this.add(title, a, a, true, true, more); e.setAllDayDates(a, new Date(a.getTime() + DAY)); return e; }

  app() {
    return {
      GuestStatus: { NO: 'NO' }, newRecurrence: () => ({ addYearlyRule: () => ({}) }),
      getDefaultCalendar: () => { this.calls++; if (!this.allowed) throw new Error('You do not have permission to call CalendarApp.getDefaultCalendar.'); return this; },
    };
  }
}

/** "2027-01-05 18:30" or "2027-01-05" in India. */
export const at = (s: string) => new Date(`${s.slice(0, 10)}T${s.slice(11) || '00:00'}:00+05:30`);
/** The two forms the script uses, and the time alone. */
export const show = (d: Date, how: string) => { const s = new Date(d.getTime() + ZONE).toISOString(); return how.startsWith('HH') ? s.slice(11, 16) : s.slice(0, 10); };
