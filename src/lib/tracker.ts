import type { Op, TrackerData } from './types';
import { browserStore } from './browser-store';
import { CALENDAR_SCRIPT, type CalendarInfo } from './calendar';
import { GOALS_FROM } from './notes';
import { applyOp, emptyData, enqueue } from './ops';
import { sampleData } from './sample';
import { SheetStorage, type SheetConnection } from './storage/sheet';
import type { TrackerStorage } from './storage/types';

export interface TrackerState {
  /** boot: first moment of the page. new: nothing connected. live: a real store. sample: demo, saves nothing. */
  mode: 'boot' | 'new' | 'live' | 'sample';
  data: TrackerData;
  /** The person's Google Calendar, when the script in the sheet can reach it. */
  calendar: CalendarInfo | null;
  loaded: boolean;
  loading: boolean;
  /** Changes not yet confirmed by the store. */
  waiting: number;
  failed: '' | 'save' | 'load';
  error: string;
}

const BOOT: TrackerState = { mode: 'boot', data: emptyData(), calendar: null, loaded: false, loading: false, waiting: 0, failed: '', error: '' };
const BATCH = 60;
/** How long the calendar on screen is good enough. */
const CALENDAR_AGE = 5 * 60_000;

/**
 * Holds the tracker on screen and keeps it in step with its storage.
 * Changes show at once, wait in a list that survives a reload, and are retried until saved.
 */
export class Tracker {
  private state = BOOT;
  private listeners = new Set<() => void>();
  private storage: TrackerStorage | null = null;
  private queue: Op[] = [];
  private sending = 0;
  private tries = 0;
  /** Goes up whenever a save starts or ends, to spot a read that overlapped one. */
  private saves = 0;
  private loadedAt = 0;
  private calendarAt = 0;
  /** Goes up with every question for the calendar, so only the newest answer counts. */
  private calendarAsked = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly open: (c: SheetConnection) => TrackerStorage = c => new SheetStorage(c)) {}

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.state;
  static bootState = () => BOOT;

  private set(part: Partial<TrackerState>) {
    this.state = { ...this.state, ...part, waiting: this.queue.length };
    this.listeners.forEach(fn => fn());
  }

  /** Called once in the browser. */
  start() {
    if (this.state.mode !== 'boot') return;
    const conn = browserStore.get<SheetConnection>('connect');
    if (!conn) return this.set({ mode: 'new' });
    this.storage = this.open(conn);
    this.queue = browserStore.get<Op[]>('queue') ?? [];
    const cached = browserStore.get<TrackerData>('data');
    this.set({ mode: 'live', data: cached ?? emptyData(), calendar: browserStore.get<CalendarInfo>('calendar'), loaded: !!cached });
    void this.refresh();
  }

  /** Resolves to true if this browser will remember the connection. Throws if the sheet refuses it. */
  async connect(conn: SheetConnection): Promise<boolean> {
    const storage = this.open(conn);
    const data = await storage.load();
    this.storage = storage;
    this.queue = [];
    this.loadedAt = Date.now();
    this.set({ mode: 'live', data, calendar: null, loaded: true, failed: '', error: '' });
    this.keep();
    void this.loadCalendar();
    return browserStore.set('connect', conn);
  }

  /** For setting up another device. */
  connection() { return this.storage ? browserStore.get<SheetConnection>('connect') : null; }

  sample() { this.set({ ...BOOT, mode: 'sample', data: sampleData(), loaded: true }); }

  /** Forgets the connection on this device. Refuses while something is unsaved. */
  disconnect(): boolean {
    if (this.queue.length) return false;
    ['connect', 'data', 'queue', 'calendar'].forEach(k => browserStore.remove(k));
    clearTimeout(this.timer);
    this.storage = null;
    this.calendarAsked++;
    this.set({ ...BOOT, mode: 'new' });
    return true;
  }

  change(op: Op, wait = 500) {
    if (this.storage) this.queue = enqueue(this.queue, op, this.sending);
    this.set({ data: applyOp(this.state.data, op) });
    if (!this.storage) return;
    this.keep();
    this.later(wait);
  }

  retry() { this.tries = 0; this.calendarAt = 0; void this.flush(); void this.refresh(); }

  /** Reads the store again if the last read is older than maxAge milliseconds. */
  refreshIfOlder(maxAge: number) { if (Date.now() - this.loadedAt > maxAge) void this.refresh(); }

  async flush() {
    const storage = this.storage;
    if (!storage || this.sending || !this.queue.length) return;
    clearTimeout(this.timer);
    this.sending = Math.min(this.queue.length, BATCH);
    this.saves++;
    const batch = this.queue.slice(0, this.sending);
    let failed = false;
    try { await storage.save(batch); } catch { failed = true; }
    this.saves++;
    if (!failed) this.queue = this.queue.slice(this.sending);
    this.sending = 0;
    this.tries = failed ? this.tries + 1 : 0;
    this.keep();
    this.set({ failed: failed ? 'save' : '' });
    if (this.queue.length) this.later(failed ? Math.min(60000, 3000 * 2 ** this.tries) : 50);
    /* A plan was saved, so see how it stands in the calendar. */
    else if (!failed && batch.some(op => op.t === 'day' && op.date < GOALS_FROM)) void this.loadCalendar(0);
  }

  async refresh() {
    const storage = this.storage;
    if (!storage || this.state.loading) return;
    this.set({ loading: true });
    const before = this.saves;
    try {
      const fresh = await storage.load();
      if (storage !== this.storage) return;
      if (before !== this.saves || this.sending) {
        /* A save overlapped this read, so the answer may be old: read again. */
        this.set({ loading: false });
        setTimeout(() => void this.refresh(), 1500);
        return;
      }
      this.loadedAt = Date.now();
      this.set({ data: this.queue.reduce(applyOp, fresh), loaded: true, loading: false, error: '', failed: this.state.failed === 'load' ? '' : this.state.failed });
      this.keep();
      void this.loadCalendar();
    } catch (e) {
      if (storage !== this.storage) return;
      this.set({ loading: false, failed: 'load', error: e instanceof Error ? e.message : String(e) });
    }
    if (this.queue.length) this.later(50);
  }

  /** Apart from the rest, so a slow or refused calendar never holds up the habits. */
  async loadCalendar(maxAge = CALENDAR_AGE) {
    const storage = this.storage;
    if (!storage?.calendar || (this.state.data.script ?? 1) < CALENDAR_SCRIPT || Date.now() - this.calendarAt < maxAge) return;
    const asked = ++this.calendarAsked;
    try {
      const calendar = await storage.calendar();
      if (asked !== this.calendarAsked) return;
      this.calendarAt = Date.now();
      this.set({ calendar });
      browserStore.set('calendar', calendar);
    } catch { /* The last answer stays on screen. */ }
  }

  private later(ms: number) { clearTimeout(this.timer); this.timer = setTimeout(() => void this.flush(), ms); }

  private keep() {
    if (!this.storage) return;
    browserStore.set('queue', this.queue);
    if (this.state.loaded) browserStore.set('data', this.state.data);
  }
}
