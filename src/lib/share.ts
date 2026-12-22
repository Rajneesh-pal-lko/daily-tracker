import type { SheetConnection } from './storage/sheet';

/*
 * A link that fills in the connect form on another device. The connection sits after the #,
 * which browsers never send to a server. It is only filled in: the person still presses Connect.
 */
const PREFIX = '#connect=';

export const connectLink = (c: SheetConnection, page: string) => page.split('#')[0] + PREFIX + encodeURIComponent(btoa(JSON.stringify([c.url, c.key])));

export function readConnectLink(hash: string): SheetConnection | null {
  if (!hash.startsWith(PREFIX)) return null;
  try {
    const [url, key] = JSON.parse(atob(decodeURIComponent(hash.slice(PREFIX.length)))) as unknown[];
    return typeof url === 'string' && typeof key === 'string' ? { url, key } : null;
  } catch { return null; }
}

/** A Google Calendar page with a daily reminder filled in, starting on a date at "HH:MM". */
export function reminderLink(date: string, time: string, page: string) {
  const day = date.replaceAll('-', ''), [h = 0, m = 0] = time.split(':').map(Number);
  const end = Math.min(h * 60 + m + 10, 23 * 60 + 59);
  const stamp = (min: number) => `${day}T${String(Math.floor(min / 60)).padStart(2, '0')}${String(min % 60).padStart(2, '0')}00`;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: 'Colour today’s squares', details: page.split('#')[0]!, dates: `${stamp(h * 60 + m)}/${stamp(end)}`, recur: 'RRULE:FREQ=DAILY' });
  return `https://calendar.google.com/calendar/render?${q}`;
}
