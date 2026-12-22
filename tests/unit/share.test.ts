import { describe, expect, it } from 'vitest';
import { connectLink, readConnectLink, reminderLink } from '@/lib/share';

const conn = { url: 'https://script.google.com/macros/s/AB_c-1/exec', key: 'a+/=b' };

describe('connect link', () => {
  it('carries the connection after the #, where no server sees it', () => {
    const link = new URL(connectLink(conn, 'https://example.com/daily-tracker/#settings'));
    expect(link.pathname + link.search).toBe('/daily-tracker/');
    expect(readConnectLink(link.hash)).toEqual(conn);
  });
  it('ignores anything else', () => {
    for (const hash of ['', '#today', '#connect=', '#connect=%', '#connect=e30=', '#connect=WzEsMl0=']) expect(readConnectLink(hash)).toBeNull();
  });
});

describe('reminder link', () => {
  it('repeats daily, never holds the connection, and stays within the day', () => {
    const q = new URL(reminderLink('2027-01-05', '21:00', 'https://example.com/#connect=secret')).searchParams;
    expect(q.get('dates')).toBe('20270105T210000/20270105T211000');
    expect(q.get('recur')).toBe('RRULE:FREQ=DAILY');
    expect(q.get('details')).toBe('https://example.com/');
    expect(new URL(reminderLink('2027-01-05', '23:55', '')).searchParams.get('dates')).toBe('20270105T235500/20270105T235900');
  });
});
