import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newHabit } from '@/lib/constants';
import { applyOp, emptyData, enqueue } from '@/lib/ops';
import type { TrackerStorage } from '@/lib/storage/types';
import { Tracker } from '@/lib/tracker';
import type { Op, TrackerData } from '@/lib/types';

const set = (v: string, date = '2027-01-05'): Op => ({ t: 'set', date, id: 'g', v });

describe('applyOp', () => {
  const start = (): TrackerData => ({ ...emptyData(), habits: [{ ...newHabit('Gym'), id: 'g' }], log: { '2027-01-05': { v: { g: 'Done' }, note: 'hi' }, '2027-01-06': { v: { g: 'Partly' } } } });

  it('does not change the data it was given', () => {
    const before = start(), copy = structuredClone(before);
    applyOp(before, set(''));
    expect(before).toEqual(copy);
  });
  it('renames logged days, also when two labels swap', () => {
    const d = start(), h = d.habits[0]!;
    const key = [{ ...h.key[0]!, label: 'Partly', was: 'Done' }, { ...h.key[1]!, label: 'Done', was: 'Partly' }];
    const after = applyOp(d, { t: 'habit', habit: { ...h, key } });
    expect(after.log['2027-01-05']?.v.g).toBe('Partly');
    expect(after.log['2027-01-06']?.v.g).toBe('Done');
    expect(after.habits[0]!.key[0]).not.toHaveProperty('was');
  });
});

describe('enqueue', () => {
  it('keeps only the newest value, but never touches what is being sent', () => {
    expect(enqueue([set('Done')], set('Partly'))).toEqual([set('Partly')]);
    expect(enqueue([set('Done')], set('Partly'), 1)).toEqual([set('Done'), set('Partly')]);
  });
});

describe('Tracker', () => {
  let saved: Op[][], offline: boolean, stored: TrackerData;
  const storage: TrackerStorage = {
    load: async () => { if (offline) throw new Error('offline'); return structuredClone(stored); },
    save: async ops => { if (offline) throw new Error('offline'); saved.push(ops); stored = ops.reduce(applyOp, stored); },
  };
  const conn = { url: 'u', key: 'k' };

  beforeEach(() => {
    vi.useFakeTimers();
    saved = []; offline = false; stored = emptyData();
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => items.set(k, v), removeItem: (k: string) => items.delete(k) });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('shows a change at once and saves it shortly after', async () => {
    const t = new Tracker(() => storage);
    await t.connect(conn);
    t.change(set('Done'));
    expect(t.getState()).toMatchObject({ waiting: 1, data: { log: { '2027-01-05': { v: { g: 'Done' } } } } });
    await vi.advanceTimersByTimeAsync(600);
    expect(t.getState().waiting).toBe(0);
    expect(saved).toEqual([[set('Done')]]);
  });

  it('keeps changes made offline through a reload and sends them later', async () => {
    const t = new Tracker(() => storage);
    await t.connect(conn);
    offline = true;
    t.change(set('Done'));
    await vi.advanceTimersByTimeAsync(600);
    expect(t.getState()).toMatchObject({ waiting: 1, failed: 'save' });
    expect(t.disconnect()).toBe(false);

    const reopened = new Tracker(() => storage);
    reopened.start();
    expect(reopened.getState().data.log['2027-01-05']?.v.g).toBe('Done');
    offline = false;
    await vi.advanceTimersByTimeAsync(20000);
    reopened.retry();
    await vi.advanceTimersByTimeAsync(5000);
    expect(reopened.getState()).toMatchObject({ waiting: 0, failed: '' });
    expect(stored.log['2027-01-05']?.v.g).toBe('Done');
  });

  it('does not let a slow read undo a newer change', async () => {
    const t = new Tracker(() => storage);
    await t.connect(conn);
    let answer = () => {};
    const slow = new Promise<TrackerData>(r => { answer = () => r(emptyData()); });
    vi.spyOn(storage, 'load').mockReturnValueOnce(slow);
    const reading = t.refresh();
    t.change(set('Done'));
    await vi.advanceTimersByTimeAsync(600);
    answer();
    await reading;
    expect(t.getState().data.log['2027-01-05']?.v.g).toBe('Done');
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.getState().data.log['2027-01-05']?.v.g).toBe('Done');
  });
});
