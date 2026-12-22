import { readCalendar } from '../calendar';
import type { Op, TrackerData } from '../types';
import type { TrackerStorage } from './types';

export interface SheetConnection { url: string; key: string }

export const isSheetUrl = (u: string) => /^https:\/\/script\.google\.com\/(a\/)?macros\/[\w./-]+\/exec$/.test(u);

/** Keeps the tracker in the person's own Google Sheet, through apps-script/Code.gs. */
export class SheetStorage implements TrackerStorage {
  constructor(private readonly conn: SheetConnection) {}

  load() { return this.call<TrackerData>('getData'); }
  async save(ops: Op[]) { await this.call('applyOps', ops); }
  async calendar() { return readCalendar(await this.call('calendar')); }

  private async call<T>(fn: string, ops?: Op[]): Promise<T> {
    let text: string;
    try {
      /* A plain-text body avoids a CORS preflight, which Apps Script cannot answer. The key stays out of the URL. */
      const res = await fetch(this.conn.url, { method: 'POST', body: JSON.stringify({ key: this.conn.key, fn, ops }) });
      text = await res.text();
    } catch {
      throw new Error(navigator.onLine
        ? 'Could not reach the sheet. Check the link, and that "Who has access" is set to Anyone.'
        : 'You are offline.');
    }
    let out: T & { error?: string };
    try { out = JSON.parse(text); } catch {
      throw new Error('That link did not answer like the tracker script. Deploy it again and copy the new link.');
    }
    if (out.error) throw new Error(out.error);
    return out;
  }
}
