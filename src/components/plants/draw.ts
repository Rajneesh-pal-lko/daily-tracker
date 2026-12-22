/* Small helpers that write SVG paths. The ground is y = 0, and up is negative. */

export type Random = () => number;
/** The same plant gets the same shape every time. */
export function random(seed: number): Random {
  let s = (seed % 2147483646) + 1;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  next(); next();
  return next;
}

/** 0 until a, 1 from b, and in between on the way. */
export const from = (g: number, a: number, b: number) => Math.min(1, Math.max(0, (g - a) / (b - a)));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const n = (x: number) => Math.round(x * 10) / 10;

export const circle = (x: number, y: number, r: number) => (r < 0.3 ? '' : `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`);

/** A clump of leaves: a circle with a bumpy edge. */
export function puff(x: number, y: number, r: number, rnd: Random, bumps = 9): string {
  if (r < 1) return '';
  let d = circle(x, y, r * 0.8);
  const turn = rnd() * 6.3;
  for (let i = 0; i < bumps; i++) { const a = turn + (i / bumps) * 6.283; d += circle(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * mix(0.27, 0.38, rnd())); }
  return d;
}

/** A pointed leaf or petal from x, y. The angle is in radians, and 0 points right. */
export function leaf(x: number, y: number, length: number, angle: number, width = 0.36): string {
  const c = Math.cos(angle), s = Math.sin(angle), p = (u: number, v: number) => `${n(x + (u * c - v * s) * length)} ${n(y + (u * s + v * c) * length)}`;
  return `M${n(x)} ${n(y)}C${p(0.25, -width)} ${p(0.75, -width)} ${p(1, 0)}C${p(0.75, width)} ${p(0.25, width)} ${n(x)} ${n(y)}z`;
}

/** A petal with a round tip. */
export function petal(x: number, y: number, length: number, angle: number, width = 0.4): string {
  const c = Math.cos(angle), s = Math.sin(angle), p = (u: number, v: number) => `${n(x + (u * c - v * s) * length)} ${n(y + (u * s + v * c) * length)}`;
  return `M${n(x)} ${n(y)}C${p(0.3, -width * 0.7)} ${p(0.75, -width * 1.25)} ${p(1, -width * 0.28)}C${p(1.07, 0)} ${p(1.07, 0)} ${p(1, width * 0.28)}C${p(0.75, width * 1.25)} ${p(0.3, width * 0.7)} ${n(x)} ${n(y)}z`;
}

/** Petals all round a point. */
export const ring = (x: number, y: number, length: number, count: number, width: number, turn = 0, shape = petal) =>
  Array.from({ length: count }, (_, i) => shape(x, y, length, turn + (i / count) * 6.283, width)).join('');

/** A tapering limb from one point to another, bent sideways by `bend`. */
export function limb(x1: number, y1: number, w1: number, x2: number, y2: number, w2: number, bend = 0): string {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, px = -dy / len, py = dx / len;
  const mx = (x1 + x2) / 2 + px * bend, my = (y1 + y2) / 2 + py * bend, wm = (w1 + w2) / 2;
  return `M${n(x1 + px * w1)} ${n(y1 + py * w1)}Q${n(mx + px * wm)} ${n(my + py * wm)} ${n(x2 + px * w2)} ${n(y2 + py * w2)}L${n(x2 - px * w2)} ${n(y2 - py * w2)}Q${n(mx - px * wm)} ${n(my - py * wm)} ${n(x1 - px * w1)} ${n(y1 - py * w1)}z`;
}
export const line = (x1: number, y1: number, x2: number, y2: number, bend = 0) => {
  const dx = x2 - x1, dy = y2 - y1;
  return `M${n(x1)} ${n(y1)}Q${n((x1 + x2) / 2 - dy * bend)} ${n((y1 + y2) / 2 + dx * bend)} ${n(x2)} ${n(y2)}`;
};
