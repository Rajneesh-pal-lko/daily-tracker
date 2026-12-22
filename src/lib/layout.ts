import type { Planting } from './garden';
import { random } from './random';
import type { Size } from './species';

/*
 * Where everything stands in the garden. There are two ways to look at it: "natural", scattered like in a
 * real garden, and "rows", sorted by how often something is done.
 *
 * Nothing here is stored. Places follow from the ids and the width of the screen, in the order things were
 * planted, so a plant keeps its place when it grows and when something new is planted after it.
 */
export type Arrangement = 'natural' | 'rows' | /** A look over the fence, on Today. */ 'strip';
export interface Spot { x: number; /** Of its foot. */ y: number; /** How big it is drawn: smaller further away. */ s: number }
export interface Oval { x: number; y: number; rx: number; ry: number }
export interface Place {
  w: number;
  h: number;
  /** Where the lawn begins. */
  horizon: number;
  /** Size of things on this screen. */
  unit: number;
  spots: Map<string, Spot>;
  cottage: Spot;
  bench: Spot | null;
  pond: Oval | null;
  /** The middle of the path and half its width, from the cottage to the viewer. */
  path: { x: number; y: number; r: number }[];
  rows: { size: Size; /** Of its sign. */ top: number; /** The foot of each row of plants. */ feet: number[] }[];
}

export const ORDER: Size[] = ['giant', 'tree', 'bush', 'flower'];
/** Half the width a planting needs on the ground, its height, and how far back (0) or in front (1) it can stand. */
const NEEDS: Record<Size, { r: number; h: number; from: number; to: number }> = {
  giant: { r: 142, h: 330, from: 0.03, to: 0.46 },
  tree: { r: 122, h: 240, from: 0.06, to: 0.62 },
  bush: { r: 112, h: 118, from: 0.2, to: 0.88 },
  flower: { r: 92, h: 60, from: 0.26, to: 0.95 },
};
/** How much of the lawn the plantings may cover before it grows longer. */
const COVER = 0.36;
const TRIES = 260;
/** Depth of the lawn on Today. */
const STRIP = 210;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Everything looks half as deep as it is wide, because we look at the lawn from the side. */
const FLAT = 0.5;

export function arrange(plantings: Pick<Planting, 'id' | 'seed' | 'size' | 'near'>[], w: number, how: Arrangement): Place {
  return how === 'rows' ? inRows(plantings, w) : scattered(plantings, w, how === 'strip');
}

const unitFor = (w: number) => clamp(w / 1250, 0.6, 1.3);
const horizonFor = (w: number) => Math.round(clamp(w * 0.23, 170, 340));

function scattered(plantings: Pick<Planting, 'id' | 'seed' | 'size' | 'near'>[], screen: number, strip: boolean): Place {
  const unit = strip ? 0.62 : unitFor(screen), horizon = strip ? 142 : horizonFor(screen);
  const area = plantings.reduce((sum, p) => sum + Math.PI * (NEEDS[p.size].r * unit) ** 2 * FLAT * 0.8, 0);
  /* In steps, so one more plant only now and then makes the lawn longer. The strip gets wider instead. */
  const w = strip ? Math.max(screen, Math.ceil(area / (STRIP * COVER) / 120) * 120 + 120) : screen;
  const deep = strip ? STRIP : Math.max(w < 640 ? 540 : 600 * Math.max(1, unit * 0.95), Math.ceil(area / (w * COVER) / 120) * 120 + 60), h = Math.round(horizon + deep);
  const depth = (y: number) => mix(0.66, 1.1, clamp((y - horizon) / deep, 0, 1)) * unit;

  const cottage = { x: w * (w < 640 ? 0.8 : 0.84), y: horizon + 40 * unit, s: unit * 0.92 };
  const pondY = horizon + deep * 0.5, pondR = 165 * depth(pondY) * (w < 640 || strip ? 0.8 : 1);
  const pond = { x: Math.max(pondR + 8, w * 0.2), y: pondY, rx: pondR, ry: pondR * 0.28 };
  const path = curve([[cottage.x - 15 * unit, cottage.y], [w * 0.98, horizon + deep * 0.34], [w * 0.3, horizon + deep * 0.6], [w * 0.47, h + 30]], t => mix(9, 40, t) * unit);
  const benchAt = path[Math.round(path.length * 0.42)]!, bench = strip ? null : { x: Math.min(w - 90 * unit, benchAt.x + 118 * unit), y: benchAt.y - 6, s: depth(benchAt.y) * 0.95 };

  const taken: (Oval & { h: number; w: number })[] = [
    { x: cottage.x, y: cottage.y, rx: 96 * unit, ry: 34 * unit, h: 0, w: 0 },
    { x: pond.x, y: pond.y, rx: pond.rx * 1.08, ry: pond.ry * 1.25, h: 0, w: 0 },
    ...(bench ? [{ x: bench.x, y: bench.y, rx: 66 * unit, ry: 26 * unit, h: 0, w: 0 }] : []),
  ];
  const spots = new Map<string, Spot>();

  /* Ids begin with the time they were made. */
  for (const p of [...plantings].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const rnd = random(p.seed + 3), need = NEEDS[p.size], friends = p.near.map(id => spots.get(id)).filter(s => !!s);
    let best: Spot | null = null, bestScore = -Infinity;
    for (let i = 0; i < TRIES; i++) {
      const y = horizon + deep * mix(need.from, need.to, rnd()), s = depth(y), rx = need.r * s, side = Math.min(rx * 0.86, w * 0.3);
      const x = mix(side, w - side, rnd());
      let room = 1.6;
      for (const t of taken) room = Math.min(room, Math.hypot((x - t.x) / (rx + t.rx), (y - t.y) / (rx * FLAT + t.ry)));
      for (const q of path) if (Math.abs(q.y - y) < 60) room = Math.min(room, Math.hypot((x - q.x) / (rx * 0.8 + q.r), (y - q.y) / (rx * FLAT * 0.8 + q.r)));
      /* Nothing small may end up behind the leaves of something tall. */
      const hides = (front: { x: number; y: number; w: number; h: number }, back: { x: number; y: number }) =>
        front.h > 0 && front.y > back.y && Math.abs(front.x - back.x) < front.w && back.y > front.y - front.h && back.y < front.y - front.h * 0.18;
      const me = { x, y, w: rx * 0.95, h: need.h * s };
      const hidden = taken.filter(t => (t.h || t.rx > 0) && (hides(me, t) || hides(t, me))).length;
      const far = friends.length ? Math.min(...friends.map(f => Math.hypot(x - f.x, (y - f.y) / FLAT))) / w : 0;
      const score = Math.min(room, 1) * 3 + room * 0.45 - hidden * 0.9 - far * 0.9;
      if (score > bestScore) { bestScore = score; best = { x: Math.round(x), y: Math.round(y), s }; }
    }
    if (!best) continue;
    spots.set(p.id, best);
    taken.push({ x: best.x, y: best.y, rx: need.r * best.s, ry: need.r * best.s * FLAT, w: need.r * best.s * 0.95, h: need.h * best.s });
  }
  return { w, h, horizon, unit, spots, cottage, bench, pond, path, rows: [] };
}

/** Width of one place in a row, and the distance to the row in front of it. */
const ROW: Record<Size, { w: number; h: number }> = { giant: { w: 330, h: 360 }, tree: { w: 270, h: 262 }, bush: { w: 260, h: 172 }, flower: { w: 214, h: 146 } };
const SIGN = 52, EMPTY = 120, LABEL = 46;

function inRows(plantings: Pick<Planting, 'id' | 'seed' | 'size'>[], w: number): Place {
  const unit = clamp(w / 1250, 0.6, 1.1), horizon = horizonFor(w), side = clamp(w * 0.03, 8, 44), spots = new Map<string, Spot>(), rows: Place['rows'] = [];
  let y = horizon;
  for (const size of ORDER) {
    const here = plantings.filter(p => p.size === size), cell = ROW[size].w * unit, most = Math.max(1, Math.floor((w - side * 2) / cell)), feet: number[] = [];
    /* The great trees stand right at the far end, so they reach into the sky. */
    const top = size === 'giant' ? 24 : y + 10;
    y = size === 'giant' ? Math.max(horizon + 70 * unit, 24 + SIGN) : top + SIGN;
    for (let i = 0; i < here.length; i += most) {
      const row = here.slice(i, i + most), gap = (w - side * 2) / row.length;
      y = i || size !== 'giant' ? y + (ROW[size].h - (i ? 0 : 34)) * unit : Math.max(y, 24 + SIGN + (ROW.giant.h - 40) * unit);
      feet.push(y);
      row.forEach((p, j) => spots.set(p.id, { x: Math.round(side + gap * (j + 0.5)), y: Math.round(y), s: unit }));
      y += LABEL;
    }
    if (!here.length) y += EMPTY;
    rows.push({ size, top, feet });
  }
  return { w, h: Math.round(y + 40), horizon, unit, spots, cottage: { x: w * 0.9, y: horizon + 34 * unit, s: unit * 0.8 }, bench: null, pond: null, path: [], rows };
}

function curve(p: [number, number][], r: (t: number) => number) {
  const steps = 60;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, a = (1 - t) ** 3, b = 3 * t * (1 - t) ** 2, c = 3 * t * t * (1 - t), d = t ** 3;
    return { x: a * p[0]![0] + b * p[1]![0] + c * p[2]![0] + d * p[3]![0], y: a * p[0]![1] + b * p[1]![1] + c * p[2]![1] + d * p[3]![1], r: r(t) };
  });
}
