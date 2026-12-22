import { DEFAULT_KEY } from './constants';
import type { Habit, KeyColor } from './types';

/*
 * Every habit gets its own marker colour, so a whole month or year can be read at a glance.
 * It takes the place of the default green, yellow and red only. Colours a person chose stay as they are.
 */
const MARKERS = [
  { full: '#FF7A59', light: '#FFB7A3' }, { full: '#4DB2FF', light: '#A3D7FF' }, { full: '#3CCB7F', light: '#9BE3BC' }, { full: '#A78BFA', light: '#D0C1FD' },
  { full: '#FF7EB6', light: '#FFBBD8' }, { full: '#2CCFC4', light: '#93E5DF' }, { full: '#B4DC3A', light: '#D8EC97' }, { full: '#FF9F2E', light: '#FFCC90' },
];
const MISSED = '#A9ADB8';

type Marker = (typeof MARKERS)[number];
const isDefault = (k: KeyColor) => DEFAULT_KEY.some(d => d.kind === k.kind && d.color === k.color);
const ink = (key: KeyColor[], m: Marker) =>
  key.map(k => (isDefault(k) ? { ...k, color: k.kind === 'done' ? m.full : k.kind === 'partly' ? m.light : MISSED } : k));

/** The habits with a marker colour each. A habit keeps its colour when others are added, edited or moved. */
export function withMarkers(habits: Habit[]): Habit[] {
  const used = new Set(habits.flatMap(h => h.key.map(k => k.color)));
  const marker = new Map<string, Marker>();
  [...habits].sort((a, b) => (a.id < b.id ? -1 : 1)).forEach((h, i) => {
    if (!h.key.some(isDefault)) return;
    const m = MARKERS.find(x => !used.has(x.full)) ?? MARKERS[i % MARKERS.length]!;
    used.add(m.full);
    marker.set(h.id, m);
  });
  return habits.map(h => { const m = marker.get(h.id); return m ? { ...h, key: ink(h.key, m) } : h; });
}
