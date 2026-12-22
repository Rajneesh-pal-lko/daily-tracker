import type { Place } from '@/lib/layout';
import { random, type Random } from '@/lib/random';
import { mix } from '../plants/draw';
import { LOOKS, type Light } from './light';
import type { Shade } from './paint';

/*
 * Everything in the garden that never moves: mountains, woods, the lawn, the path and the pond.
 * It is painted once, on a canvas of its own under the one that moves.
 */
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** The same colour, but see-through. */
const thin = (rgb: string, alpha: number) => rgb.replace(/[\d.]+\)$/, `${alpha})`);

export function paintGround(ctx: Ctx, place: Place, light: Light, shade: Shade) {
  const look = LOOKS[light], { w, h, horizon, unit } = place, far = Math.max(0.5, Math.min(1.25, w / 1300, horizon / 240));
  mountains(ctx, w, horizon, far, look.peaks, light);
  hills(ctx, w, horizon - 30 * far, 46 * far, look.hills[0], 0.0031 / far, 1.2);
  hills(ctx, w, horizon - 12 * far, 30 * far, look.hills[1], 0.0047 / far, 4.1);
  woods(ctx, w, horizon + 2, far * 0.72, look.woods[0], 5);
  /* Mist between the woods and the hills. */
  const mist = ctx.createLinearGradient(0, horizon - 70 * far, 0, horizon + 6);
  mist.addColorStop(0, look.haze + '00'); mist.addColorStop(1, look.haze + '66');
  ctx.fillStyle = mist; ctx.fillRect(0, horizon - 70 * far, w, 80 * far);
  woods(ctx, w, horizon + 12, far, look.woods[1], 9);

  lawn(ctx, place, shade);
  if (place.path.length) path(ctx, place, shade);
  for (const row of place.rows) for (const y of row.feet) soil(ctx, w, y, unit, shade);
  if (place.pond) pond(ctx, place.pond, light, shade);
  grass(ctx, place, shade);

  /* A little darker towards the viewer, which draws the eye into the garden. */
  const near = ctx.createLinearGradient(0, h - 150, 0, h);
  near.addColorStop(0, '#0b3a1c00'); near.addColorStop(1, '#0b3a1c2e');
  ctx.fillStyle = near; ctx.fillRect(0, h - 150, w, 150);
}

function mountains(ctx: Ctx, w: number, horizon: number, far: number, [near, back]: [string, string], light: Light) {
  for (const [layer, color, tall] of [[0, back, 190], [1, near, 138]] as const) {
    const r = random(31 + layer * 17), points: [number, number][] = [[-160, horizon - 20]];
    for (let x = -120 - layer * 60, up = true; x < w + 260; x += (up ? 62 + r() * 60 : 48 + r() * 46) * far * 1.25, up = !up) points.push([x, horizon - (up ? tall * (0.72 + r() * 0.42) : tall * (0.3 + r() * 0.26)) * far * (w < 640 ? 0.8 : 1)]);
    points.push([w + 300, horizon]);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-160, horizon + 20);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(w + 300, horizon + 20); ctx.fill();
    points.forEach(([x, y], i) => {
      const before = points[i - 1], after = points[i + 1];
      if (!before || !after || y > before[1] || y > after[1]) return;
      /* The side away from the sun, and snow on the high ones. */
      ctx.fillStyle = '#1c2f5a1f';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(after[0], after[1]); ctx.lineTo(after[0], horizon + 20); ctx.lineTo(x - 12 * far, horizon + 20); ctx.lineTo(x + 9 * far, mix(y, horizon, 0.55)); ctx.lineTo(x - 5 * far, mix(y, horizon, 0.3)); ctx.fill();
      if (horizon - y < tall * far * (w < 640 ? 0.62 : 0.8)) return;
      const at = (p: [number, number], t: number): [number, number] => [mix(x, p[0], t), mix(y, p[1], t)], a = at(before, 0.36), b = at(after, 0.4);
      ctx.fillStyle = light === 'night' ? '#93a3dc' : light === 'sunset' ? '#ffd9cc' : '#fbfdff'; ctx.globalAlpha = layer ? 0.9 : 0.7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(b[0], b[1]);
      for (let k = 1; k <= 5; k++) ctx.lineTo(mix(b[0], a[0], k / 6), mix(b[1], a[1], k / 6) + (k % 2 ? 7 : -5) * far);
      ctx.lineTo(a[0], a[1]); ctx.fill();
      ctx.globalAlpha = 1;
    });
  }
}

function hills(ctx: Ctx, w: number, y: number, rise: number, color: string, f: number, turn: number) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, y + 90);
  for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, y - rise * (0.5 + 0.36 * Math.sin(x * f + turn) + 0.22 * Math.sin(x * f * 2.3 + turn * 2)));
  ctx.lineTo(w, y + 90); ctx.fill();
}

function woods(ctx: Ctx, w: number, y: number, k: number, color: string, seed: number) {
  const r = random(seed);
  ctx.fillStyle = color; ctx.fillRect(0, y - 14 * k, w, 60 * k);
  for (let x = -10; x < w + 30; x += (9 + r() * 13) * k) {
    const s = (13 + r() * 15) * k, foot = y + Math.sin(x * 0.006) * 5 * k;
    ctx.fillStyle = color;
    if (r() > 0.6) for (let i = 0; i < 3; i++) { const v = foot - s * 2.5 + i * s * 0.62, half = s * (0.3 + i * 0.17); ctx.beginPath(); ctx.moveTo(x, v - s * 0.3); ctx.lineTo(x + half, v + s * 0.86); ctx.lineTo(x - half, v + s * 0.86); ctx.fill(); }
    else {
      ctx.beginPath(); for (const [dx, dy, q] of [[0, -1, 0.9], [-0.6, -0.6, 0.66], [0.62, -0.62, 0.7], [0.1, -1.45, 0.62]] as const) { ctx.moveTo(x + dx * s + q * s, foot + dy * s); ctx.arc(x + dx * s, foot + dy * s, q * s, 0, TAU); } ctx.fill();
      ctx.fillStyle = '#ffffff16'; ctx.beginPath(); ctx.arc(x - s * 0.25, foot - s * 1.5, s * 0.5, 0, TAU); ctx.fill();
    }
  }
}

function lawn(ctx: Ctx, { w, h, horizon }: Place, shade: Shade) {
  const deep = h - horizon, r = random(41);
  const edge = (y: number, i: number) => { ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w + 16; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.0042 + i * 2.2) * 7 + Math.sin(x * 0.0019 + i) * 9); ctx.lineTo(w, h); };
  const base = ctx.createLinearGradient(0, horizon, 0, h);
  for (const [at, c] of [[0, '#b9dd86'], [0.22, '#a3d475'], [0.6, '#83c462'], [1, '#62ac50']] as const) base.addColorStop(at, shade(c));
  ctx.fillStyle = base; edge(horizon + 10, 0); ctx.fill();
  /* Low swells of the ground, each catching some light on top. */
  const swells = Math.round(deep / 130);
  for (let i = 1; i < swells; i++) {
    const y = horizon + deep * (i / swells) ** 1.15, g = ctx.createLinearGradient(0, y - 12, 0, y + 90);
    g.addColorStop(0, thin(shade('#e2f2a0'), 0.26)); g.addColorStop(1, thin(shade('#e2f2a0'), 0));
    ctx.fillStyle = g; edge(y, i + 1); ctx.fill();
  }
  for (let i = 0; i < (w * deep) / 26000; i++) {
    const t = r(), x = r() * w, y = horizon + 30 + deep * t, rx = (60 + r() * 130) * mix(0.6, 1.2, t);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.3);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx), c = shade(r() > 0.5 ? '#ffff9e' : '#12602a');
    g.addColorStop(0, thin(c, 0.12)); g.addColorStop(1, thin(c, 0));
    ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
  }
}

/** Short strokes all over the lawn, so it looks like grass from close by, and a few wild flowers. */
function grass(ctx: Ctx, place: Place, shade: Shade) {
  const { w, h, horizon, pond } = place, deep = h - horizon, r = random(77), tones = ['#3f9142', '#58a84c', '#cdea93', '#a9d96f', '#2f7d3b'].map(() => new Path2D());
  const colors = ['#3f9142', '#58a84c', '#cdea93', '#a9d96f', '#2f7d3b'];
  const onPath = (x: number, y: number) => place.path.some(p => Math.abs(p.y - y) < 9 && Math.abs(p.x - x) < p.r - 4) || place.rows.some(b => b.feet.some(f => y > f - 13 && y < f + 13));
  const inPond = (x: number, y: number) => !!pond && ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1.1;
  const flower = (x: number, y: number, s: number, c: string) => { ctx.fillStyle = shade(c); ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.257; ctx.moveTo(x + Math.cos(a) * s + s * 0.62, y + Math.sin(a) * s); ctx.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.62, 0, TAU); } ctx.fill(); ctx.fillStyle = shade('#ffd84d'); ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, TAU); ctx.fill(); };
  const wild: [number, number, number, Random][] = [];
  for (let i = 0; i < (w * deep) / 74; i++) {
    const t = r() ** 0.85, x = r() * w, y = horizon + 14 + (deep - 8) * t, tone = Math.floor(r() * tones.length), s = mix(0.5, 1.15, t), L = (4 + r() * 6) * s, lean = (r() - 0.45) * 4 * s;
    if (onPath(x, y) || inPond(x, y)) continue;
    tones[tone]!.moveTo(x, y); tones[tone]!.quadraticCurveTo(x, y - L * 0.6, x + lean, y - L);
    if (i % 90 === 0 && t > 0.05) wild.push([x, y, s, r]);
  }
  ctx.lineCap = 'round'; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.42;
  tones.forEach((p, i) => { ctx.strokeStyle = shade(colors[i]!); ctx.stroke(p); });
  ctx.globalAlpha = 0.9;
  wild.forEach(([x, y, s], i) => flower(x, y, 1.5 * s, i % 4 ? '#ffffff' : '#fff0a0'));
  ctx.globalAlpha = 1;
}

function path(ctx: Ctx, { path: p, unit }: Place, shade: Shade) {
  const r = random(19), wobble = p.map((_, i) => [1 + 0.05 * Math.sin(i * 0.9) + 0.04 * Math.sin(i * 0.37 + 1), 1 + 0.05 * Math.sin(i * 0.7 + 2) + 0.04 * Math.sin(i * 0.31)] as const);
  const shape = (k: number, dy = 0) => { ctx.beginPath(); p.forEach((q, i) => ctx.lineTo(q.x - q.r * k * wobble[i]![0], q.y + dy)); [...p].reverse().forEach((q, i) => ctx.lineTo(q.x + q.r * k * wobble[p.length - 1 - i]![1], q.y + dy)); ctx.closePath(); };
  ctx.lineJoin = 'round';
  ctx.fillStyle = shade('#6ea24f'); shape(1.14, 1); ctx.fill();
  ctx.fillStyle = shade('#cfb283'); shape(1, 0); ctx.fill();
  ctx.fillStyle = shade('#e6d1a4'); shape(0.78, 0); ctx.fill();
  ctx.fillStyle = shade('#f1e2bf'); shape(0.36, 0); ctx.fill();
  /* Pebbles */
  for (let i = 0; i < 420; i++) {
    const q = p[Math.floor(r() * p.length)]!, k = q.r / (40 * unit), x = q.x + (r() - 0.5) * 1.8 * q.r, y = q.y + (r() - 0.5) * 14;
    ctx.fillStyle = shade(['#b99c6c', '#fff3d6', '#c9ae80', '#a88b60'][i % 4]!); ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.ellipse(x, y, (1 + r() * 2.6) * (0.4 + k), (0.6 + r() * 1.3) * (0.4 + k), 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function soil(ctx: Ctx, w: number, y: number, unit: number, shade: Shade) {
  const side = Math.max(8, Math.min(44, w * 0.03)) - 6, r = random(Math.round(y)), deep = 17 * unit;
  const box = (x: number, top: number, width: number, height: number) => { ctx.beginPath(); ctx.roundRect(x, top, width, height, height / 2); ctx.fill(); };
  ctx.fillStyle = '#123c2533'; box(side - 3, y - deep + 5, w - side * 2 + 6, deep * 2);
  ctx.fillStyle = shade('#6b452d'); box(side, y - deep, w - side * 2, deep * 2);
  ctx.fillStyle = shade('#85593b'); box(side + 4, y - deep + 1, w - side * 2 - 8, deep * 1.35);
  for (let i = 0; i < w / 7; i++) { ctx.fillStyle = shade(['#a67850', '#573621', '#96683f'][i % 3]!); ctx.beginPath(); ctx.ellipse(side + 14 + r() * (w - side * 2 - 28), y - deep + 5 + r() * (deep * 2 - 9), 1 + r() * 2.4, 0.8 + r() * 1.2, 0, 0, TAU); ctx.fill(); }
}

function pond(ctx: Ctx, { x, y, rx, ry }: NonNullable<Place['pond']>, light: Light, shade: Shade) {
  const r = random(8), bumps = Array.from({ length: 14 }, () => 1 + (r() - 0.5) * 0.12);
  const shape = (k: number, dy: number) => { ctx.beginPath(); for (let i = 0; i <= 14; i++) { const at = (j: number) => { const a = (j / 14) * TAU, b = bumps[j % 14]! * k; return [x + Math.cos(a) * rx * b, y + dy + Math.sin(a) * ry * b] as const; }; const [ax, ay] = at(i), [bx, by] = at(i + 1); if (!i) ctx.moveTo((ax + bx) / 2, (ay + by) / 2); else ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } ctx.closePath(); };
  ctx.fillStyle = shade('#6fa04c'); shape(1.12, 3); ctx.fill();
  ctx.fillStyle = shade('#c2ad80'); shape(1.06, 1); ctx.fill();
  ctx.fillStyle = shade('#8f7d58'); shape(1, 0); ctx.fill();
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry), [top, low] = light === 'sunset' ? ['#f3a98a', '#8a6fae'] : light === 'night' ? ['#3b55a8', '#1c2c66'] : ['#a9dcf2', '#4da3cf'];
  g.addColorStop(0, top!); g.addColorStop(1, low!);
  ctx.fillStyle = g; shape(0.97, 2); ctx.fill();
  ctx.save(); shape(0.97, 2); ctx.clip();
  ctx.fillStyle = '#ffffff40'; for (const [dx, dy, a, b] of [[-0.35, -0.45, 0.34, 0.1], [0.3, -0.2, 0.26, 0.07], [-0.1, 0.35, 0.3, 0.06]] as const) { ctx.beginPath(); ctx.ellipse(x + rx * dx, y + ry * dy, rx * a, ry * b, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}
