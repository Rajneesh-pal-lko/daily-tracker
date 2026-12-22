import type { Shade } from './paint';

type P2 = readonly [number, number];
/** A point of a tail or a neck, with half its width there. */
type P3 = readonly [number, number, number];
const TAU = Math.PI * 2;
const paths = new Map<string, Path2D>();

/** Simple soft shapes, to draw animals with. Every animal looks to the right and stands on y = 0. */
export class Pen {
  constructor(readonly ctx: CanvasRenderingContext2D, readonly shade: Shade) {}

  /** Draws with the origin somewhere else, turned and stretched. */
  at(x: number, y: number, turn: number, draw: () => void, sx = 1, sy = 1) {
    const { ctx } = this;
    ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(turn); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    draw(); ctx.restore();
  }
  oval(x: number, y: number, rx: number, ry: number, color: string, turn = 0) {
    const { ctx } = this;
    ctx.fillStyle = this.shade(color); ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU); ctx.fill();
  }
  /** A closed shape that runs softly along these points. */
  blob(points: P2[], color: string) {
    const { ctx } = this, n = points.length;
    ctx.fillStyle = this.shade(color); ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [ax, ay] = points[i % n]!, [bx, by] = points[(i + 1) % n]!, mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (!i) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(ax, ay, mx, my);
    }
    ctx.fill();
  }
  /** A tail or a neck: a soft line that changes in width. */
  ribbon(points: P3[], color: string) {
    const left: P2[] = [], right: P2[] = [], last = points.length - 1, steps = 5;
    for (let i = 0; i < last; i++) {
      const a = points[Math.max(0, i - 1)]!, b = points[i]!, c = points[i + 1]!, d = points[Math.min(last, i + 2)]!;
      for (let k = i ? 1 : 0; k <= steps; k++) {
        const t = k / steps, at = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
        const run = (j: 0 | 1) => c[j] - a[j] + 2 * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t + 3 * (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t;
        const dx = run(0), dy = run(1), len = Math.hypot(dx, dy) || 1, x = at(0), y = at(1), w = Math.max(0.2, at(2));
        left.push([x - (dy / len) * w, y + (dx / len) * w]); right.push([x + (dy / len) * w, y - (dx / len) * w]);
      }
    }
    const { ctx } = this, end = points[last]!, start = points[0]!;
    ctx.fillStyle = this.shade(color); ctx.beginPath();
    for (const [x, y] of left) ctx.lineTo(x, y);
    for (const [x, y] of right.reverse()) ctx.lineTo(x, y);
    ctx.fill();
    for (const [x, y, w] of [start, end]) { ctx.beginPath(); ctx.arc(x, y, w, 0, TAU); ctx.fill(); }
  }
  /** A leg with one joint. */
  leg(points: P2[], width: number, color: string) {
    const { ctx } = this;
    ctx.strokeStyle = this.shade(color); ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); for (const [x, y] of points) ctx.lineTo(x, y); ctx.stroke();
  }
  shape(d: string, color: string) {
    let path = paths.get(d);
    if (!path) paths.set(d, (path = new Path2D(d)));
    this.ctx.fillStyle = this.shade(color); this.ctx.fill(path);
  }
  fade(alpha: number, draw: () => void) { const { ctx } = this, before = ctx.globalAlpha; ctx.globalAlpha = before * alpha; draw(); ctx.globalAlpha = before; }
}

export const mix2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const mix3 = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mixAll = (a: P2[], b: P2[], t: number) => a.map((p, i) => mix2(p, b[i]!, t));
export const mixTail = (a: P3[], b: P3[], t: number) => a.map((p, i) => mix3(p, b[i]!, t));
