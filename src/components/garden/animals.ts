import { mix } from '../plants/draw';
import { mix2, mixAll, mixTail, type Pen } from './pen';

/*
 * How each animal looks in a pose. They look to the right and stand on y = 0. What makes them move is in life.ts.
 * `step` turns once with every stride, `go` is 0 when standing and 1 at full speed.
 */
const { sin, cos, PI } = Math;
const EYE = '#1d1512';
function eye(p: Pen, x: number, y: number, r: number, closed = false) {
  if (closed) { p.leg([[x - r, y], [x, y + r * 0.5], [x + r, y]], r * 0.6, EYE); return; }
  p.oval(x, y, r, r * 1.08, EYE); p.oval(x + r * 0.3, y - r * 0.38, r * 0.36, r * 0.36, '#ffffff');
}

/* ---------- squirrel ---------- */
export interface SquirrelPose { step: number; go: number; /** Sitting up. */ up: number; t: number; nut: boolean; look: number; blink: boolean; coat: number }
const COATS = [
  { base: '#b9632f', dark: '#8d4720', belly: '#f7e6cb', tail: '#a5531f', glow: '#e09a5c', stripes: false },
  /* The palm squirrel of Indian gardens. */
  { base: '#8f7c66', dark: '#5d4f40', belly: '#f1e9da', tail: '#75654f', glow: '#c4b59c', stripes: true },
  { base: '#8f9299', dark: '#64676e', belly: '#f3f2ee', tail: '#7b7e86', glow: '#c9cbd1', stripes: false },
];
export function squirrel(p: Pen, s: SquirrelPose) {
  const c = COATS[s.coat % COATS.length]!, reach = sin(s.step) * s.go, wave = sin(s.t * 5 + 1) * (0.6 + s.go * 1.5), flick = Math.max(0, sin(s.t * 1.7) - 0.86) * 30 * (1 - s.go);
  const still: [number, number, number][] = [[-9, -8, 2.2], [-17, -11, 4.6], [-22, -20 - flick * 0.3, 6.2], [-18 + flick * 0.4, -30, 6], [-22 + flick, -37, 3.6], [-27 + flick, -37, 0.8]];
  const run: [number, number, number][] = [[-10, -9, 2.2], [-17, -13 + wave * 0.5, 4.4], [-25, -14 + wave, 5.6], [-33, -12 + wave * 1.6, 5.4], [-40, -11 + wave * 2, 3.4], [-45, -11 + wave * 2.2, 0.8]];
  const sit: [number, number, number][] = [[-5, -3, 2.4], [-14, -4, 5.4], [-18, -15, 7.2], [-14 + flick * 0.3, -27, 7.4], [-17 + flick * 0.7, -36, 5.2], [-24 + flick, -37, 1]];
  const tail = mixTail(mixTail(still, run, s.go), sit, s.up);
  p.ribbon(tail, c.tail);
  p.ribbon(tail.map(([x, y, w]) => [x + w * 0.18, y - w * 0.12, w * 0.55] as const), c.glow);

  const front = 11 + reach * 8, hind = -7 - reach * 8;
  if (s.up < 0.6) { p.leg([[-5, -6], [hind + 5, -3.4], [hind + 4, -0.8]], 2.6, c.dark); p.leg([[8, -8], [front + 2, -4], [front + 2.4, -0.8]], 2.2, c.dark); }
  const pitch = cos(s.step) * 0.2 * s.go;
  p.at(0, 0, pitch, () => {
    p.blob(mixAll([[-13, -6], [-12, -13], [-4, -15.5], [5, -14.4], [12, -14.5], [13.5, -9], [8, -5], [-2, -4], [-10, -3.4]], [[-8, -2], [-9.5, -9], [-6, -17], [-1, -24], [5, -24.5], [7.4, -18], [7.6, -10], [5.5, -2.6], [-2, -0.6]], s.up), c.base);
    p.blob(mixAll([[-4, -5.6], [4, -7.6], [11, -9.6], [12, -8], [7, -4.6], [-2, -3.6]], [[1, -3], [2.6, -11], [3, -20], [6.4, -20], [7.2, -11], [5.4, -3]], s.up), c.belly);
    if (c.stripes) for (const k of [0, 1, 2]) p.leg([mix2([-10, -11 - k * 1.9], [-8 + k * 1.6, -8], s.up), mix2([-1, -12.4 - k * 1.3], [-5 + k * 1.5, -16], s.up), mix2([9, -12 - k * 1.1], [-1 + k * 1.2, -22.5], s.up)], 0.8, '#f3ead8');
    const [hx, hy] = mix2([-6.4, -7], [-2.4, -6], s.up);
    p.oval(hx, hy, 6.4, 5.6, c.base, -0.3); p.oval(hx - 0.6, hy - 0.8, 4.2, 3.6, c.glow, -0.3);
  });
  if (s.up < 0.6) { p.leg([[-6, -5], [hind + 1, -3], [hind, -0.8]], 3, c.base); p.leg([[hind, -0.7], [hind + 4, -0.6]], 1.8, c.dark); p.leg([[8, -8], [front, -4], [front, -0.8]], 2.4, c.base); p.leg([[front, -0.7], [front + 2.4, -0.6]], 1.6, c.dark); }
  else p.leg([[-1, -1], [5.5, -0.9]], 2.6, c.dark);

  const nibble = s.up * sin(s.t * 17) * 0.5 * (s.nut ? 1 : 0), [nx, ny] = mix2([16 + s.go * 1.5, -17 + s.go * 1.5], [6.4, -29], s.up);
  if (s.up > 0.4) {
    p.leg([[4, -19], [8, -16.4], [11.4, -20.4 + nibble]], 2.2, c.base);
    if (s.nut) { p.oval(12.6, -22 + nibble, 2.6, 2.9, '#a9713a'); p.oval(12.6, -23.8 + nibble, 2.8, 1.4, '#7a4c24'); }
  }
  p.at(nx, ny + nibble * 0.5, s.look * 0.3 + pitch * 0.4, () => {
    p.blob([[-3.4, -3.4], [-3.6, -8], [-1.8, -9.6], [0, -7], [0.6, -3.6]], c.dark); p.blob([[-1.4, -3.6], [-1.2, -8.6], [0.8, -10], [2.4, -6.8], [2.4, -3.4]], c.base);
    p.blob([[-5, 1], [-5, -3.6], [-1, -5.4], [4, -4.4], [8, -0.8], [8, 1.6], [4, 3.8], [-1, 4.4]], c.base);
    p.blob([[0.6, 1.4], [4, 0], [8, 0.6], [7.8, 2], [4, 3.9], [0, 4]], c.belly);
    p.oval(8, -0.2, 0.9, 0.8, '#3a221c'); eye(p, 2.8, -1.4, 1.35, s.blink);
  });
}

/* ---------- rabbit ---------- */
export interface RabbitPose { step: number; go: number; up: number; graze: number; ear: number; t: number; blink: boolean; coat: number }
const FURS = [['#a8835f', '#86643f', '#f3e6d4', '#e2a9a0'], ['#f4efe8', '#d8cfc4', '#ffffff', '#f2b3b3'], ['#8d8a8c', '#6c696c', '#efedec', '#dca5a5'], ['#d3a878', '#ad8453', '#fbf0df', '#e8aca0']] as const;
export function rabbit(p: Pen, s: RabbitPose) {
  const [base, dark, light, pink] = FURS[s.coat % FURS.length]!, reach = sin(s.step) * s.go, front = 9 + reach * 7, hind = -5 - reach * 8;
  if (s.up < 0.5) p.leg([[6, -7], [front + 2, -3.4], [front + 2.4, -0.8]], 2.8, dark);
  p.at(-6, -2, -0.72 * s.up + cos(s.step) * 0.16 * s.go, () => p.at(6, 2, 0, () => {
    p.oval(-14.5, -9.4, 3.8, 3.6, light);
    p.blob([[-14, -5], [-14, -13], [-6, -18.6], [3, -17.4], [10, -15.6], [13, -10], [9, -4], [-2, -2], [-10, -1.6]], base);
    p.blob([[-2, -3], [5, -6.6], [11, -10], [12, -7], [7, -3.4], [0, -2]], light);
    p.oval(-6.4, -8, 7.4, 6.8, base, -0.2); p.oval(-7.4, -9.2, 5, 4.4, s.coat === 1 ? '#ffffff' : light, -0.2);
    p.fade(s.coat === 1 ? 0 : 0.72, () => p.oval(-7.2, -9, 5.4, 4.8, base, -0.2));
    const [hx, hy] = mix2([14.4, -18.4], [19, -7.4], s.graze), chew = s.graze * sin(s.t * 14) * 0.4;
    p.at(hx, hy + chew, 0.5 * s.up + 0.42 * s.graze, () => {
      const ear = (x: number, turn: number, color: string, inside?: string) => p.at(x, -3.4, turn - 0.5 * s.go, () => { p.blob([[-2, 0.6], [-3.2, -8], [-1.6, -16], [0.6, -17], [2.4, -9], [2, 0.6]], color); if (inside) p.blob([[-0.8, -1.6], [-1.6, -8], [-0.4, -14], [1, -8.4], [0.9, -1.6]], inside); });
      ear(-2.4, -0.5 - s.ear * 0.5, dark); ear(-0.2, -0.16 + s.ear * 0.3, base, pink);
      p.blob([[-6, 1], [-5.6, -4], [-1, -6], [4, -4.6], [7, -0.6], [6.4, 2.4], [2, 4.6], [-3, 4.4]], base);
      p.oval(4.4, 1.6, 2.8, 2.2, light); p.oval(6.7, 0, 0.9, 0.7, '#c47a78'); eye(p, 1.6, -1, 1.45, s.blink);
    });
  }));
  p.leg([[-7, -5], [hind - 1.5, -3], [hind - 1, -1.2]], 4, base); p.leg([[hind - 1.5, -1.1], [hind + 6, -1]], 2.4, light);
  if (s.up < 0.5) { p.leg([[8, -7], [front, -3.6], [front, -0.9]], 3, base); p.leg([[front, -1], [front + 2.4, -0.9]], 2, light); }
}

/* ---------- hedgehog ---------- */
export interface HedgehogPose { step: number; go: number; ball: number; sniff: number; t: number; blink: boolean }
const SPINES = Array.from({ length: 34 }, (_, i) => { const row = i % 3, u = Math.floor(i / 3) / 11; return { a: mix(3.3, 5.95, u + row * 0.03), r: 1 - row * 0.2, tone: ['#5b4433', '#8a6b4d', '#c2a27a'][row]! }; });
export function hedgehog(p: Pen, s: HedgehogPose) {
  const bob = sin(s.step * 2) * 0.5 * s.go, open = 1 - s.ball;
  if (open > 0.3) for (const [x, f] of [[-7, 0], [-3, PI], [5, PI], [8, 0]] as const) p.leg([[x, -3], [x + sin(s.step + f) * 2.4 * s.go, -0.6]], 2.4, '#a58262');
  p.at(9 * open, -5.6 + bob, 0.16 + s.sniff * 0.22, () => {
    p.blob([[-6, 4], [-6, -5], [-1, -6], [5, -2.6], [10, 0.6], [9.4, 2.8], [4, 4.4]], '#e3c7a1'); p.oval(-1.6, -3.6, 2, 2.3, '#c9a67c'); p.oval(10, 0.9, 1.4, 1.2, EYE); eye(p, 3.6, -1.2, 1.15, s.blink);
    p.leg([[4, 2.8], [7, 2.5]], 0.6, '#a27c58');
  }, open, open);
  p.at(0, bob, 0, () => {
    p.blob([[-15, -1.4], [-14.6, -9], [-7, -15.4], [2, -15], [7.6, -9.4], [mix(7, 12, s.ball), -3], [4, -1], [-6, -0.6]], '#6b5140');
    for (const q of SPINES) { const x = -3 + cos(q.a) * 12.4 * q.r, y = -4 + sin(q.a) * 11.4 * q.r, turn = q.a + 0.25; p.leg([[x - cos(turn) * 2.6, y - sin(turn) * 2.6], [x + cos(turn) * 3, y + sin(turn) * 3]], 1.1, q.tone); }
  });
}

/* ---------- small birds ---------- */
export interface BirdPose { flying: number; flap: number; peck: number; look: number; hop: number; t: number; blink: boolean; coat: number }
const FEATHERS = [
  { back: '#7f6a55', wing: '#6a5745', breast: '#ec6f35', belly: '#f6efe2', cap: '#7f6a55', cheek: '#ec6f35', bill: '#4a3b32', tail: 9 },
  { back: '#5e97cf', wing: '#3f78bb', breast: '#f8dd55', belly: '#fbeea0', cap: '#3f78bb', cheek: '#ffffff', bill: '#3a3f4c', tail: 9 },
  { back: '#a87a50', wing: '#7e5535', breast: '#ede1cc', belly: '#f6efe2', cap: '#8a5a37', cheek: '#e6d8c2', bill: '#5a4635', tail: 9 },
  { back: '#55b14a', wing: '#3b8f3c', breast: '#8dd358', belly: '#b9e67c', cap: '#4aa643', cheek: '#6cc355', bill: '#e2453c', tail: 17 },
  { back: '#1f93d2', wing: '#1673b8', breast: '#f39038', belly: '#fbbf72', cap: '#1a7fc4', cheek: '#ffffff', bill: '#2c2f38', tail: 7 },
] as const;
export function bird(p: Pen, s: BirdPose) {
  const c = FEATHERS[s.coat % FEATHERS.length]!;
  if (s.flying > 0.5) {
    const wing = (color: string, k: number) => p.at(-0.5, -1.6, 0, () => p.blob([[4, 0], [2, -7 * k], [-3, -16 * k], [-8, -17 * k], [-8.6, -9 * k], [-6, 0]], color), 1, 1);
    const k = cos(s.flap);
    p.at(0, -6, -0.12, () => {
      wing(c.wing, k * 0.9);
      p.blob([[-6, -1.6], [-7 - c.tail, -3], [-8 - c.tail, 0], [-7 - c.tail, 2.4], [-6, 1.6]], c.wing);
      p.blob([[-9, 0], [-4, -4], [4, -4.6], [9, -2], [8, 2], [2, 4.4], [-5, 2.6]], c.back); p.blob([[-6, 1.4], [0, 1], [7, 0.4], [6, 2.8], [1, 4.4], [-4, 3]], c.breast);
      p.oval(8.6, -2.4, 3.9, 3.6, c.cap); p.oval(9.4, -1.2, 2.6, 2.1, c.cheek); p.blob([[11.6, -3], [16.4, -1.6], [11.6, -0.4]], c.bill); eye(p, 9.6, -2.8, 0.85);
      wing(c.back, k); p.at(-0.5, -1.6, 0, () => p.blob([[1, -2 * k], [-3, -12 * k], [-7, -14.5 * k], [-7.4, -8 * k], [-4, -1 * k]], c.wing));
    });
    return;
  }
  p.leg([[-0.6, -3], [0.2, -0.4]], 0.9, '#8a6a4a'); p.leg([[1.8, -3], [2.6, -0.4]], 0.9, '#8a6a4a'); p.leg([[0, -0.3], [2.4, -0.3]], 0.8, '#8a6a4a'); p.leg([[2.4, -0.3], [4.6, -0.3]], 0.8, '#8a6a4a');
  p.at(1, -4, s.peck * 0.95 - s.hop * 0.12, () => p.at(-1, 4, 0, () => {
    p.at(-6, -5.6, -0.24 - s.hop * 0.3 + sin(s.t * 3) * 0.04, () => p.blob([[2, -2], [-c.tail, -1.2], [-c.tail - 1.4, 0.4], [-c.tail, 1.6], [2, 2]], c.wing));
    p.blob([[-9, -5], [-7, -9.4], [-1, -12], [5, -13.4], [8.4, -9.6], [6.4, -4.6], [0, -2.4], [-6, -3]], c.back);
    p.blob([[-3, -3.4], [2, -7], [7.4, -11], [8.2, -8], [5.6, -4], [0, -2.4]], c.breast); p.oval(-0.6, -3.7, 3.4, 1.4, c.belly, -0.1);
    p.blob([[3, -9.6], [-2, -10], [-8, -5.6], [-10.5, -3.6], [-5, -4.2], [1, -6]], c.wing); p.leg([[1, -7.6], [-6, -5]], 0.8, c.cheek);
    p.at(5.4, -13.6, s.look * 0.2 - s.peck * 0.2, () => {
      p.oval(0, 0, 4.2, 3.9, c.cap); p.oval(1.4, 0.9, 2.7, 2.2, c.cheek); p.blob([[3.6, -1.2], [8, 0.2], [3.6, 1.6]], c.bill); eye(p, 1.6, -0.7, 0.95, s.blink);
    }, 1 - Math.abs(s.look) * 0.12);
  }));
}
/** A bird so far away that it is only its two wings. */
export function farBird(p: Pen, flap: number, color: string) {
  const k = sin(flap) * 4;
  p.leg([[-8, -k - 1], [-4, -k * 0.7 - 2.4], [0, 0], [4, -k * 0.7 - 2.4], [8, -k - 1]], 1.3, color);
}

/* ---------- duck ---------- */
export interface DuckPose { dip: number; t: number; look: number; blink: boolean; kind: 'drake' | 'hen' | 'duckling' }
export function duck(p: Pen, s: DuckPose) {
  const small = s.kind === 'duckling', drake = s.kind === 'drake';
  const body = small ? '#f6d458' : drake ? '#c9c4bb' : '#a67c52', wing = small ? '#e0b23a' : drake ? '#8f8a82' : '#7f5a38', head = small ? '#f8dc6c' : drake ? '#1d7a55' : '#96693f', breast = small ? '#fbe48c' : drake ? '#7a4630' : '#b98d61';
  const { ctx } = p;
  ctx.save(); ctx.beginPath(); ctx.rect(-60, -80, 120, 80.6); ctx.clip();
  p.at(0, 0.5, s.dip * 0.16 + sin(s.t * 2) * 0.02, () => {
    p.blob([[-14, -4], [-20, -12], [-15, -11], [-6, -11.6], [3, -12.4], [12, -11], [16, -5], [13, 3], [-12, 3]], body);
    p.blob([[7, -11.6], [13, -10.6], [16.4, -5], [13, 2], [7, 2]], breast);
    if (drake) p.blob([[-14, -5], [-21, -12.5], [-15, -11], [-10, -8]], '#2c2f33');
    p.blob([[7, -9], [0, -11], [-9, -9.6], [-15, -7.4], [-8, -3.6], [2, -3.4]], wing); if (!small) p.leg([[-8, -5.2], [-3, -4.8]], 1.8, '#3f63c9');
    const [hx, hy] = mix2([13.4, -22], [23, -1], s.dip);
    p.ribbon([[10.5, -7, 4.6], [mix(12.4, 18, s.dip), mix(-14, -10, s.dip), 3.5], [hx - 0.6, hy + 1.6, 3.6]], small ? body : drake ? '#1a6d4c' : head);
    if (drake && s.dip < 0.5) p.leg([[9.2, -12.4], [15.4, -12.6]], 1.6, '#ffffff');
    p.at(hx, hy, s.dip * 1.1 + s.look * 0.12, () => {
      p.oval(0, 0, 5.2, 4.7, head); p.blob([[3.6, -1.8], [7, -0.6], [11.6, 0.6], [11.4, 2.2], [6, 2.4], [3.4, 2.2]], small || !drake ? '#ef9a3c' : '#f0c23a'); eye(p, 1.6, -1.4, 1.05, s.blink);
    });
  });
  ctx.restore();
}

/* ---------- spotted deer ---------- */
export interface DeerPose { step: number; go: number; graze: number; ear: number; t: number; blink: boolean; stag: boolean }
const SPOTS = Array.from({ length: 17 }, (_, i) => [-22 + (i % 6) * 8 + (i % 2) * 2, -48.5 + Math.floor(i / 6) * 4.6 + (i % 3)] as const);
export function deer(p: Pen, s: DeerPose) {
  const base = '#b8794a', dark = '#94592f', light = '#f6e7d2';
  const leg = (x: number, phase: number, color: string, front: boolean) => { const a = sin(s.step + phase) * 0.42 * s.go, lift = Math.max(0, cos(s.step + phase)) * 4 * s.go, kx = x + sin(a) * 16 + (front ? 1 : -2), fx = kx + sin(a * 0.6) * 15 + (front ? 0 : 2); p.leg([[x, -36], [kx, -19 - lift * 0.4], [fx, -2 - lift]], 3.4, color); p.leg([[fx, -2 - lift], [fx + 1.6, -1 - lift]], 3, '#3d2a20'); };
  leg(-14, PI, dark, false); leg(15, 0, dark, true);
  p.at(-28, -47, 0.5 + sin(s.t * 2.3) * 0.1, () => { p.blob([[2, -3], [-3, -1], [-5, 8], [-2, 10], [2, 4]], light); p.blob([[2, -3], [-2, -2], [-3, 5], [0, 7], [2.4, 3]], base); });
  p.blob([[-29, -40], [-28, -51], [-16, -55], [2, -52.6], [16, -54], [27, -54], [29, -44], [20, -34], [0, -31], [-20, -31]], base);
  p.blob([[-16, -33], [2, -34], [20, -37], [14, -33], [0, -30.6], [-12, -31]], light);
  p.leg([[-22, -52], [0, -51], [20, -52.5]], 1.6, dark);
  for (const [x, y] of SPOTS) p.oval(x, y, 1.25, 1.05, light);
  leg(-21, 0, base, false); leg(21, PI, base, true);
  const g = s.graze, hx = mix(38, 45, g), hy = mix(-75, -10, g);
  p.ribbon([[21, -46, 8.5], [mix(30, 35, g), mix(-58, -38, g), 5.6], [hx - 3, hy + mix(5, -5, g), 4.2]], base); p.ribbon([[24, -42, 4], [mix(33, 37, g), mix(-56, -33, g), 2.4], [hx - 1, hy + mix(7, -2, g), 2]], light);
  p.at(hx, hy + sin(s.t * 11) * 0.5 * g, mix(0.12, 1.05, g), () => {
    if (s.stag) for (const [color, d] of [[dark, 3], ['#d2b48a', 0]] as const) { p.leg([[-2 + d, -4], [-6 + d, -14], [-3 + d, -26]], 1.9, color); p.leg([[-5 + d, -12], [1 + d, -17]], 1.5, color); p.leg([[-4.6 + d, -20], [-10 + d, -25]], 1.4, color); }
    p.at(-4, -3.6, -2.5 - s.ear * 0.4, () => p.blob([[0, -2], [6, -3], [11, 0], [6, 2.6], [0, 2]], dark)); p.at(-3, -3, -2.1 + s.ear * 0.5, () => { p.blob([[0, -2.2], [6, -3.4], [12, 0], [6, 3], [0, 2.2]], base); p.blob([[2, -1], [6, -1.8], [10, 0], [6, 1.5]], '#e9b9a4'); });
    p.blob([[-6, 2], [-5.5, -4], [0, -5.6], [6, -3], [13, 0], [13.5, 2.6], [7, 4.4], [-1, 5]], base); p.blob([[4, 2], [9, 1.4], [13.4, 1.6], [13, 3.2], [7, 4.5]], light); p.oval(13.2, 0.4, 1.5, 1.2, EYE); eye(p, 1.6, -1.2, 1.4, s.blink);
  });
}

/* ---------- peacock ---------- */
export interface PeacockPose { step: number; go: number; /** The tail spread out, 0 to 1. */ fan: number; peck: number; t: number; blink: boolean }
export function peacock(p: Pen, s: PeacockPose) {
  const blue = '#1f4fc4', deep = '#173a94', bright = '#2f86e0', green = '#1f8a5c', eyeSpot = (x: number, y: number, k: number, turn: number) => { p.oval(x, y, 3.9 * k, 5 * k, '#b9a13a', turn); p.oval(x, y, 3 * k, 3.9 * k, '#2ca37a', turn); p.oval(x, y, 1.9 * k, 2.5 * k, '#1aa6c9', turn); p.oval(x, y, 1.1 * k, 1.5 * k, '#1b2a7a', turn); };
  if (s.fan > 0.02) {
    const shiver = sin(s.t * 22) * 0.012 * s.fan;
    for (const [ring, length, count, color] of [[0, 66, 19, '#1b7a50'], [1, 52, 16, '#249362'], [2, 38, 13, '#37ab6f']] as const)
      for (let i = 0; i < count; i++) {
        const u = (i / (count - 1)) * 2 - 1, a = -PI / 2 + u * 1.72 * s.fan + shiver * (i % 2 ? 1 : -1), L = length * mix(0.7, 1, s.fan), x = -3 + cos(a) * L, y = -17 + sin(a) * L;
        p.ribbon([[-3, -17, 1], [-3 + cos(a) * L * 0.6, -17 + sin(a) * L * 0.6, 2.6], [x, y, 4.2 - ring * 0.5]], color); eyeSpot(x, y, 0.92 - ring * 0.12, a + PI / 2);
      }
  }
  if (s.fan < 0.98) p.fade(1 - s.fan, () => {
    const sway = sin(s.step) * 1.5 * s.go;
    p.ribbon([[-4, -20, 6], [-22, -15 + sway * 0.3, 7.5], [-44, -7 + sway, 7.5], [-66, -3 + sway * 0.6, 4.5], [-76, -2, 1]], green); p.ribbon([[-6, -21, 3], [-24, -17 + sway * 0.3, 4], [-46, -9.5 + sway, 3.5], [-66, -4.5 + sway * 0.6, 2]], '#46b57c');
    for (const [x, y, k] of [[-28, -12, 0.6], [-37, -8, 0.7], [-42, -12.5, 0.62], [-50, -5, 0.76], [-57, -8, 0.66], [-64, -2.5, 0.76], [-71, -3.5, 0.6]] as const) eyeSpot(x, y + sway * 0.7, k, 1.3);
  });
  for (const [x, f] of [[-1, 0], [4, PI]] as const) { const a = sin(s.step + f) * s.go, lift = Math.max(0, cos(s.step + f)) * 3 * s.go; p.leg([[x, -11], [x + a * 3 - 1, -6 - lift * 0.5], [x + a * 6, -0.8 - lift]], 1.5, '#8d7a66'); p.leg([[x + a * 6 - 1.5, -0.6 - lift], [x + a * 6 + 3.5, -0.6 - lift]], 1.1, '#8d7a66'); }
  p.blob([[-13, -15], [-9, -23], [0, -27], [9, -27], [15, -21], [12, -13], [3, -9], [-7, -10]], blue); p.blob([[6, -19], [-2, -23], [-11, -19], [-15, -14.5], [-6, -12], [3, -13]], '#b58a55'); p.blob([[4, -19], [-2, -21.5], [-9, -18.5], [-4, -16], [2, -16]], '#dcb985');
  const nod = sin(s.step * 2) * 1.6 * s.go, hx = mix(18 + nod, 27, s.peck), hy = mix(-50, -5, s.peck);
  p.ribbon([[9, -20, 7], [mix(16, 20, s.peck), mix(-31, -20, s.peck), 4], [mix(13.5 + nod * 0.6, 26, s.peck), mix(-41, -12, s.peck), 3], [hx, hy, 3.2]], blue); p.ribbon([[12, -23, 2.5], [mix(17.5, 22, s.peck), mix(-32, -20, s.peck), 1.5], [mix(15 + nod * 0.6, 27, s.peck), mix(-41, -13, s.peck), 1.1]], bright);
  p.at(hx, hy, s.peck * 1.2, () => {
    for (const a of [-2, -1.75, -1.5]) { p.leg([[-0.5, -2.5], [cos(a) * 11, sin(a) * 11]], 0.6, deep); p.oval(cos(a) * 11.5, sin(a) * 11.5, 1.4, 1.7, bright); }
    p.oval(0.5, -0.5, 4.2, 3.6, blue); p.oval(2, 1, 2.2, 1, '#ffffff'); p.oval(1.6, -2.2, 2.2, 0.7, '#ffffff'); p.blob([[3.8, -1.6], [9, 0.6], [3.8, 1.4]], '#b8ab98'); eye(p, 1.9, -0.5, 0.95, s.blink);
  });
}

/* ---------- butterfly, bee and dragonfly ---------- */
const WINGS = [['#ff8a3d', '#5a2a12', '#ffd9a0'], ['#3f8cf0', '#183a7a', '#bfe0ff'], ['#ffd72e', '#a87a0a', '#fff4b8'], ['#ff7fb0', '#8a2c58', '#ffdbe9'], ['#9a78f0', '#43298a', '#e2d6ff'], ['#ffffff', '#8a8f9c', '#f0f3ff'], ['#37bfae', '#125a52', '#c8f5ec'], ['#f0523f', '#5c1610', '#ffcf9a']] as const;
export const BUTTERFLY_COATS = WINGS.length;
const UPPER = 'M0-1C2-10 10-14 15-11 17-6 11 1 0 1.5z', LOWER = 'M0 0.5C8 0 12 4 10 9 7 13 2 8 0 3z';
/** `open` is 1 with the wings flat and 0 with them closed. */
export function butterfly(p: Pen, open: number, coat: number, turn: number) {
  const [color, edge, spot] = WINGS[coat % WINGS.length]!, k = 0.12 + 0.88 * open;
  p.at(0, 0, turn, () => {
    for (const side of [-1, 1]) p.at(0, 0, side * 0.1, () => {
      p.shape(LOWER, edge); p.at(0.4, 0.3, 0, () => p.shape(LOWER, color), 0.8, 0.8);
      p.shape(UPPER, edge); p.at(0.4, -0.2, 0, () => p.shape(UPPER, color), 0.82, 0.82); p.oval(10, -7.5, 1.7, 1.5, spot); p.oval(6.5, 5.5, 1.5, 1.4, spot);
    }, side * k * (side < 0 ? 0.86 : 1));
    p.ribbon([[0, -4.5, 0.9], [0, 0, 1.3], [0, 7, 0.7]], '#2e2024'); p.leg([[0, -5], [-2.4, -9]], 0.5, '#2e2024'); p.leg([[0, -5], [2.4, -9]], 0.5, '#2e2024');
  });
}
export function bee(p: Pen, t: number) {
  p.fade(0.6, () => { const k = Math.abs(sin(t * 60)); p.oval(-0.5, -3.6, 1.9, 3 * (0.5 + k * 0.5), '#eaf6ff', -0.4); p.oval(1.3, -3.6, 1.9, 3 * (0.5 + k * 0.5), '#eaf6ff', 0.3); });
  p.oval(0, 0, 3.6, 2.5, '#f6b71f'); p.leg([[-1.3, -2], [-1.3, 2]], 1.1, '#3a2614'); p.leg([[0.9, -2.1], [0.9, 2.1]], 1.1, '#3a2614'); p.oval(3.3, 0, 1.6, 1.7, '#3a2614');
}
export function dragonfly(p: Pen, t: number, turn: number) {
  p.at(0, 0, turn, () => {
    const k = 0.7 + 0.3 * sin(t * 50);
    p.fade(0.55, () => { for (const [x, a] of [[1, -1.9], [1, -1.3], [2, 1.9], [2, 1.3]] as const) p.at(x, 0, a, () => p.oval(8, 0, 8, 1.7, '#dff4ff'), k); });
    p.ribbon([[4, 0, 1.6], [0, 0, 1.3], [-14, 0.5, 0.7]], '#1f8fb5'); p.oval(5, 0, 1.9, 1.9, '#2fbf9f');
  });
}
