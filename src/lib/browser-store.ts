/* Small wrapper around localStorage, which can be blocked or full. */
const PREFIX = 'dailytracker.';

export const browserStore = {
  get<T>(key: string): T | null {
    try { return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as T | null; } catch { return null; }
  },
  set(key: string, value: unknown): boolean {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch { return false; }
  },
  remove(key: string) {
    try { localStorage.removeItem(PREFIX + key); } catch { /* blocked */ }
  },
};
