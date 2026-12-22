import { createElement } from 'react';
import type { Planting } from '@/lib/garden';
import type { Place } from '@/lib/layout';
import { random } from '@/lib/random';
import type { Plant, Size } from '@/lib/species';
import { mix } from '../plants/draw';
import { PLOTS } from '../plants/PlantArt';
import { Bench, Cottage, Fence, PondLife, Reeds, Rock, Soil, Tuft } from './Decor';
import { paintGround } from './ground';
import { Butterfly, newcomer, visitors, type Animal, type Stage, type Tree } from './life';
import { LOOKS, type Light } from './light';
import { shadeWith } from './paint';
import { Pen } from './pen';
import { Studio, type Sprite } from './sprites';
import { Wind } from './wind';

const { sin, cos, min, max, PI, floor } = Math;
const TAU = PI * 2;

/** How big the flowers of each size are, small to giant. */
const FLOWER_SCALE = [0.5, 0.74, 1.04, 1.36];
/** Different drawings of the same flower. */
const KINDS = 5;
/** Height of each plant, to know where butterflies can land. */
const TALL: Partial<Record<Plant, number>> = { sunflower: 104, tulip: 88, lavender: 82, poppy: 82, marigold: 64, daisy: 72 };
/** Leaves and petals that a gust takes along, by plant. */
const LOOSE: Partial<Record<Plant, string[]>> = { blossom: ['#ffc2d6', '#ffe6ee', '#f59dbd'], wisteria: ['#c5adf1', '#e8dcff'], maple: ['#ec6a2e', '#ff9a45', '#cf4a26'], gulmohar: ['#ef4a33', '#ff7a45'], birch: ['#dbe67a', '#bdd253'], willow: ['#b1d977', '#dcf0a4'], orange: ['#70c67e'], mango: ['#6cc37c'] };
/** Height of the trunk, for squirrels. A palm or a pine is no place to hide. */
const TRUNK: Partial<Record<Plant, number>> = { mango: 118, gulmohar: 132, banyan: 112, willow: 104, blossom: 78, orange: 66, wisteria: 80, maple: 76, birch: 96 };

/** Something with a foot on the ground that the wind can bend. */
interface Thing {
  key: string;
  owner: string;
  x: number;
  y: number;
  /** Extra size, by how far away it stands. */
  s: number;
  sprite: () => Sprite | null;
  last: Sprite | null;
  /** Height in screen pixels, for how far the top moves. */
  tall: number;
  kind: 'still' | 'grass' | 'flower' | 'tree';
  /** How easily it bends, and where in its swing it is. */
  soft: number;
  phase: number;
  bend: number;
  speed: number;
  /** Opens or closes: seconds since that began, or null when it is just there. */
  born: number | null;
  leaving: boolean;
  shadow: number;
}
interface Bit { x: number; y: number; vx: number; vy: number; ground: number; t: number; life: number; color: string; r: number; kind: 'leaf' | 'drop' | 'spark' | 'fluff' | 'heart' }
interface Cloud { x: number; y: number; t: number; wide: number; top: number }

export interface Scene { place: Place; plantings: Planting[]; hidden: ReadonlySet<string>; light: Light; /** One butterfly for each habit done today. */ butterflies: number; few: boolean }

/** The garden that moves. It draws on two canvases: one for the ground, painted once, and one for everything alive. */
export class World {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly wind = new Wind();
  private scene: Scene | null = null;
  private things: Thing[] = [];
  private animals: Animal[] = [];
  private own: Butterfly[] = [];
  private bits: Bit[] = [];
  private clouds: Cloud[] = [];
  private fireflies: { x: number; y: number; f: number }[] = [];
  private stage!: Stage;
  private studio!: Studio;
  private pen!: Pen;
  private dpr = 1;
  private t = 0;
  private frame = 0;
  private before = 0;
  private slow = 0;
  /** Draws only every so many frames, on a device that cannot keep up. */
  private every = 1;
  private count = 0;
  private nextGuest = 8 + Math.random() * 14;
  private pointer: { x: number; y: number; fast: number } | null = null;
  running = false;
  /** Whether it moves as soon as it can be seen. If not, every change is drawn as one picture. */
  moves = true;
  /** Told when animals come or go. */
  onGuests?: (names: string[]) => void;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly ground: HTMLCanvasElement) { this.ctx = canvas.getContext('2d')!; }

  /* ---------- what is there ---------- */

  show(scene: Scene) {
    const old = this.scene, { place, light } = scene, first = !old, moved = first || old.place !== place;
    this.scene = scene;
    if (moved) {
      const pixels = place.w * place.h;
      this.dpr = max(1, min(window.devicePixelRatio || 1, 2, Math.sqrt(5.5e6 / pixels)));
      for (const c of [this.canvas, this.ground]) { c.width = Math.round(place.w * this.dpr); c.height = Math.round(place.h * this.dpr); }
    }
    if (moved || old.light !== light) {
      const look = LOOKS[light], shade = shadeWith(look.tint), [r, g, b] = look.tint, lit = look.lamp > 0;
      this.studio = new Studio(light, shade, shadeDry(r, g, b), this.dpr, { window: lit ? '#ffffff' : '#8fc4e0', water: '#6fc3e6' });
      this.pen = new Pen(this.ctx, shade);
      const ground = this.ground.getContext('2d')!;
      ground.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ground.clearRect(0, 0, place.w, place.h);
      paintGround(ground, place, light, shade);
      if (moved) this.things = [];
      for (const t of this.things) t.last = null;
      const r2 = random(3);
      this.fireflies = light === 'night' ? Array.from({ length: floor(place.w / 45) + 8 }, () => ({ x: r2() * place.w, y: place.horizon + (0.05 + 0.9 * r2()) * (place.h - place.horizon), f: r2() * 9 })) : [];
    }
    this.plant(first);
    if (old && !moved) for (const p of scene.plantings) { const was = old.plantings.find(q => q.id === p.id), big = (f: number[]) => f.slice(1).reduce((sum, n, i) => sum + n * 5 ** i, 0); if (was && big(p.flowers) > big(was.flowers)) this.sparkle(p.id); }
    const { trees, blooms } = this, perches = this.perches();
    this.stage = { place, light, trees, blooms, perches, pointer: this.pointer, wind: x => this.wind.at(x, this.t) };
    if (first || old.light !== light || old.place.w !== place.w || old.few !== scene.few || old.place.pond === null !== (place.pond === null)) { this.animals = visitors(this.stage, scene.few); this.own = []; this.tell(); }
    for (const a of [...this.animals, ...this.own]) a.meet(this.stage);
    while (this.own.length > scene.butterflies) this.own.pop();
    while (this.own.length < scene.butterflies) this.own.push(new Butterfly(this.stage));
    if (!this.running && !this.moves) this.still();
  }

  private trees: Tree[] = [];
  private blooms: Stage['blooms'] = [];

  /** Puts everything in its place. What was already there stays, new flowers open, and flowers that joined close. */
  private plant(first: boolean) {
    const { place, plantings, hidden } = this.scene!, { studio } = this, had = new Map(this.things.map(t => [t.key, t])), next: Thing[] = [];
    const put = (key: string, owner: string, x: number, y: number, s: number, kind: Thing['kind'], tall: number, soft: number, shadow: number, sprite: () => Sprite | null) => {
      const old = had.get(key), t: Thing = old ?? { key, owner, x, y, s, kind, tall, soft, shadow, sprite, last: null, phase: (x * 0.013 + y * 0.029) % TAU, bend: 0, speed: 0, born: first || kind !== 'flower' ? null : 0, leaving: false };
      Object.assign(t, { x, y, s, tall, soft, shadow, sprite, leaving: false });
      had.delete(key); next.push(t);
    };
    const { w, h, horizon, unit } = place, deep = h - horizon, depth = (y: number) => mix(0.66, 1.1, (y - horizon) / deep) * unit;

    /* The things that belong to the garden itself. */
    const decor = (key: string, x: number, y: number, s: number, box: readonly [number, number, number], node: Parameters<Studio['get']>[3], soft = 0) => put(key, '', x, y, 1, soft ? 'grass' : 'still', box[1] * s, soft, 0, () => studio.get(key, box, s, node));
    decor('cottage', place.cottage.x, place.cottage.y, place.cottage.s, [100, 122, 16], () => createElement(Cottage));
    if (place.bench) decor('bench', place.bench.x, place.bench.y, place.bench.s, [92, 142, 14], () => createElement(Bench));
    const posts = Math.ceil(w / (30 * unit * 0.62)) + 1, gate = place.path.length ? place.path[4]!.x : -99;
    for (let i = 0; i < posts; i++) { const x = (i - 0.5) * 30 * unit * 0.62; if (Math.abs(x - place.cottage.x) > 78 * unit && Math.abs(x - gate) > 30 * unit) put(`fence${i}`, '', x, horizon + 24 * unit + sin(x * 0.004) * 5, 1, 'still', 0, 0, 0, () => studio.get('fence', [31, 50, 4], unit * 0.62, () => createElement(Fence))); }
    if (place.pond) {
      const { x, y, rx, ry } = place.pond, s = rx / 165;
      decor('lilies', x, y - ry * 0.4, s, [168, 52, 52], () => createElement(PondLife));
      decor('reeds', x + rx * 0.86, y - ry * 0.25, s * 1.1, [30, 60, 4], () => createElement(Reeds), 0.5); decor('reeds2', x - rx * 0.7, y - ry * 0.62, s * 0.9, [30, 60, 4], () => createElement(Reeds), 0.5);
      for (let i = 0; i < 3; i++) decor(`rock${i}`, x - rx * (0.72 - i * 0.24), y + ry * (0.86 + i * 0.13), s * (1 - i * 0.12), [26, 24, 8], () => createElement(Rock, { seed: i * 7 + 3 }));
    }
    const planted = plantings.flatMap(p => place.spots.get(p.id) ?? []), r = random(29), clear = (x: number, y: number) => !place.path.some(p => Math.abs(p.y - y) < 10 && Math.abs(p.x - x) < p.r + 2) && !(place.pond && ((x - place.pond.x) / place.pond.rx) ** 2 + ((y - place.pond.y) / place.pond.ry) ** 2 < 1.25) && !place.rows.some(b => b.feet.some(f => Math.abs(f - y) < 18 * unit));
    for (let i = 0, n = min(1100, (w * deep) / 1500); i < n; i++) {
      const y = horizon + 26 + (deep - 22) * r() ** 0.9, x = r() * w, kind = floor(r() * 7), s = depth(y) * mix(0.8, 1.25, r());
      if (clear(x, y) && !planted.some(b => ((x - b.x) / (70 * b.s)) ** 2 + ((y - b.y) / (30 * b.s)) ** 2 < 1)) put(`tuft${i}`, '', x, y, s / (1.4 * unit), 'grass', 16 * s, 0.75 + r() * 0.4, 0, () => studio.get(`tuft${kind}`, [16, 22, 4], 1.4 * unit, () => createElement(Tuft, { seed: kind * 13 + 5 })));
    }

    /* And what was planted here: the habits and the goals. */
    this.trees = []; this.blooms = [];
    for (const p of plantings) {
      const spot = place.spots.get(p.id);
      if (!spot || hidden.has(p.id)) continue;
      const { x, y, s } = spot, turn = random(p.seed), dx = turn() * TAU, around = PLOTS[p.size].at;
      const bed = p.size === 'tree' && p.flowers.some(n => n) ? 88 : BED[p.size] || min(86, 26 + 13 * Math.sqrt(p.flowers.reduce((sum, n, k) => sum + n * (1 + k), 0)));
      put(`${p.id} bed`, p.id, x, y - bed * 0.34 * s, (bed * s) / (86 * unit), 'still', 0, 0, 0, () => studio.get(`bed${p.seed % 4}`, [96, 14, 74], unit, () => createElement(Soil, { seed: p.seed % 4 })));
      p.grown.forEach((g, i) => {
        /* The newest of several is the one still growing, and stands in the middle. */
        const at = around[(p.grown.length - 1 - i) % around.length]!, big = p.size === 'flower' ? 1.12 : at[2], tall = PLANT_TOP[p.size] * big * s * mix(0.4, 1, g);
        put(`${p.id} ${i}`, p.id, x + at[0] * s, y + at[1] * s, 1, p.size === 'flower' ? 'flower' : 'tree', tall, p.size === 'flower' ? 1 : p.size === 'bush' ? 0.3 : 0.2, (g < 0.08 ? 12 : SHADE[p.size] * mix(0.45, 1, g)) * big * s, () => studio.plant(p.plant, p.size, g, p.seed + i * 101, big * s, p.thirsty));
        const trunk = TRUNK[p.plant];
        if (trunk && g > 0.4) this.trees.push({ x: x + at[0] * s, y: y + at[1] * s, s: big * s * mix(0.5, 1, Math.sqrt(g)), trunk, height: PLANT_TOP[p.size] });
        if (p.size === 'bush' && g > 0.3) for (let k = 0; k < 2; k++) this.blooms.push({ x: x + (at[0] + (turn() - 0.5) * 60) * s, y: y + at[1] * s + 1, z: (50 + turn() * 30) * big * s });
      });

      /* Each flower has a place of its own around the middle, so the others stay where they are when one more opens. */
      const ring = p.size === 'flower' ? 0 : p.size === 'bush' ? 66 : 40, reach = p.size === 'flower' ? 74 : p.size === 'bush' ? 116 : 104;
      for (let k = p.flowers.length - 1; k >= 0; k--) {
        /* How many times the flowers of this size have begun again. */
        const count = p.flowers[k]!, round = p.flowers.slice(k + 1).reduce((sum, n, i) => sum + (n / 4) * 5 ** i, 0);
        for (let j = 0; j < count; j++) {
          const n = random(p.seed + k * 977 + j * 31 + round * 7), v = Math.sqrt((j + 0.2) / 20), a = dx + k * 2.1 + round * 1.3 + j * 2.39996 + (n() - 0.5) * 0.5;
          /* Under a tree or a bush they grow mostly in front, where they can be seen. */
          const angle = ring ? PI * (0.5 + (k ? 0.78 : 0.6) * sin(a)) : a, far = ring ? mix(ring, k ? reach : bed * 0.92, n()) : reach * v * mix(0.9, 1.1, n());
          const fx = x + cos(angle) * far * s, fy = y + sin(angle) * far * s * (ring && !k ? 0.36 : 0.46) + (ring ? 3 : 0), kind = floor(n() * KINDS), size = FLOWER_SCALE[k]!, more = mix(0.88, 1.1, n()) * (fy - y > 0 ? 1.03 : 0.97), tall = (TALL[p.flower] ?? 70) * size * s * more;
          put(`${p.id} f${k} ${round} ${j}`, p.id, fx, fy, more * (s / unit), 'flower', tall, 1.25 - k * 0.2, 9 * (1 + k) * s, () => studio.plant(p.flower, 'flower', 1, kind * 57 + 11, size * unit, p.thirsty));
          if (k > 0 || j % 3 === 0) this.blooms.push({ x: fx, y: fy + 1, z: tall * 0.98 });
        }
      }
    }

    /* Gone, or joined into bigger ones: they close in front of our eyes. */
    if (!first) for (const t of had.values()) if (t.kind === 'flower' && !hidden.has(t.owner) && !t.leaving && t.last && this.running) { t.leaving = true; t.born = 0; next.push(t); }
    this.things = next.sort((a, b) => a.y - b.y);
  }

  private perches(): Stage['perches'] {
    const { cottage, bench, unit, w, horizon } = this.scene!.place, s = cottage.s, out = [{ x: cottage.x - 26 * s, y: cottage.y + 1, z: 94 * s }, { x: cottage.x + 14 * s, y: cottage.y + 1, z: 94 * s }];
    if (bench) out.push({ x: bench.x - 30 * bench.s, y: bench.y + 1, z: 65 * bench.s }, { x: bench.x + 20 * bench.s, y: bench.y + 1, z: 65 * bench.s }, { x: bench.x + 68 * bench.s, y: bench.y + 1, z: 131 * bench.s });
    for (let i = 0; i < 6; i++) { const x = floor((0.06 + i * 0.13) * w / (18.6 * unit)) * 18.6 * unit; out.push({ x, y: horizon + 25 * unit + sin(x * 0.004) * 5, z: 28 * unit }); }
    return out;
  }

  private tell() { this.onGuests?.(this.animals.map(a => a.name)); }

  /* ---------- what happens ---------- */

  /** A small cloud rains on these. */
  water(ids: string[]) {
    if (!this.running) return;
    const { place, plantings } = this.scene!;
    for (const p of plantings) {
      const spot = ids.includes(p.id) && place.spots.get(p.id);
      if (!spot) continue;
      const wide = (p.size === 'giant' ? 110 : p.size === 'flower' ? 62 : 80) * spot.s;
      this.clouds.push({ x: spot.x, y: spot.y, t: 0, wide, top: (PLANT_TOP[p.size] * (p.size === 'flower' ? 1 : mix(0.5, 1, p.grown.at(-1) ?? 1)) + 46) * spot.s });
    }
  }
  /** Little lights, when something special happened. */
  private sparkle(id: string) {
    const spot = this.scene?.place.spots.get(id);
    if (!spot || !this.running || this.bits.length > 260) return;
    for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, v = 30 + Math.random() * 90; this.bits.push({ x: spot.x, y: spot.y - 30 * spot.s, vx: cos(a) * v, vy: sin(a) * v - 50, ground: spot.y + 30, t: 0, life: 0.9 + Math.random() * 0.8, color: ['#fff3a6', '#ffd84d', '#ffffff', '#ffb3cd'][i % 4]!, r: 1.6 + Math.random() * 2.4, kind: 'spark' }); }
  }
  point(at: { x: number; y: number } | null) {
    this.pointer = at && { ...at, fast: min(1, this.pointer ? Math.hypot(at.x - this.pointer.x, at.y - this.pointer.y) / 14 : 0) };
    if (this.stage) this.stage.pointer = this.pointer;
  }

  start() { if (this.running) return; this.running = true; this.before = 0; this.frame = requestAnimationFrame(this.tick); }
  stop() { this.running = false; cancelAnimationFrame(this.frame); }
  /** One picture without any movement. */
  still() { if (!this.scene) return; this.studio.time = Infinity; this.draw(); }

  private tick = (now: number) => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.tick);
    if (++this.count % this.every) return;
    const past = this.before ? now - this.before : 16;
    this.before = now;
    /* When it cannot keep up, it draws half as often, which still looks smooth. */
    this.slow = mix(this.slow, past > 30 * this.every ? 1 : 0, 0.02);
    if (this.slow > 0.6 && this.every < 2) { this.every = 2; this.slow = 0; }
    this.step(min(0.05, past / 1000));
    this.studio.time = 14;
    this.draw();
  };

  private step(dt: number) {
    const { place } = this.scene!, { w } = place;
    this.t += dt;
    this.wind.step(this.t, w);
    for (const t of this.things) {
      if (t.born !== null) { t.born += dt; if (t.born > 1.2 && !t.leaving) t.born = null; }
      if (!t.soft) continue;
      const blow = this.wind.at(t.x, this.t);
      let to = blow * t.soft;
      if (this.pointer && this.pointer.fast > 0.02) { const dx = t.x - this.pointer.x, near = 1 - Math.hypot(dx, t.y - t.tall * 0.5 - this.pointer.y) / 54; if (near > 0) to += Math.sign(dx) * near * this.pointer.fast * t.soft * 1.6; }
      if (t.kind === 'grass') { t.bend = mix(t.bend, to + sin(this.t * 3.1 + t.phase) * (0.05 + Math.abs(blow) * 0.14), min(1, dt * 9)); continue; }
      /* A stem swings back after a gust, like a spring. */
      const stiff = t.kind === 'tree' ? 9 : 34;
      t.speed += ((to - t.bend) * stiff - t.speed * (t.kind === 'tree' ? 1.7 : 3.2)) * dt; t.bend += t.speed * dt;
    }
    if (this.pointer) this.pointer.fast *= 0.94;
    this.things = this.things.filter(t => !t.leaving || t.born! < 0.8);

    for (const a of this.animals) a.step(dt);
    for (const a of this.own) a.step(dt);
    if (this.animals.some(a => a.gone)) { this.animals = this.animals.filter(a => !a.gone); this.tell(); }
    if (this.t > this.nextGuest) { this.nextGuest = this.t + 14 + Math.random() * 22; if (this.animals.length < (this.scene!.few ? 7 : 22)) { this.animals.push(newcomer(this.stage)); this.tell(); } }
    this.loose(dt);
  }

  /** Petals, leaves, seeds and drops in the air. */
  private loose(dt: number) {
    const { place, plantings, hidden } = this.scene!, { bits } = this;
    if (bits.length < 70) {
      for (const p of plantings) {
        const colors = LOOSE[p.plant], spot = place.spots.get(p.id), g = p.grown.at(-1) ?? 0;
        if (!colors || !spot || g < 0.35 || hidden.has(p.id) || Math.random() > dt * (0.12 + Math.abs(this.wind.at(spot.x, this.t)) * 1.5)) continue;
        bits.push({ x: spot.x + (Math.random() - 0.5) * 150 * spot.s, y: spot.y - PLANT_TOP[p.size] * spot.s * mix(0.3, 0.65, Math.random()) * mix(0.5, 1, g), vx: 0, vy: 0, ground: spot.y + (Math.random() - 0.3) * 60, t: Math.random() * 9, life: 14, color: colors[floor(Math.random() * colors.length)]!, r: 2.6 + Math.random() * 1.6, kind: 'leaf' });
      }
      if (Math.random() < dt * 0.35) bits.push({ x: this.wind.from > 0 ? -10 : place.w + 10, y: place.horizon + Math.random() * (place.h - place.horizon) * 0.7, vx: 0, vy: 0, ground: place.h + 40, t: Math.random() * 9, life: 40, color: '#ffffff', r: 2.2, kind: 'fluff' });
    }
    for (const b of bits) {
      b.life -= dt; b.t += dt;
      if (b.kind === 'leaf' || b.kind === 'fluff') {
        if (b.y >= b.ground) { b.life = min(b.life, 4); continue; }
        const blow = this.wind.at(b.x, this.t);
        b.vx = mix(b.vx, blow * (b.kind === 'fluff' ? 150 : 120) + sin(b.t * 2.6) * 22, dt * 2.4); b.vy = b.kind === 'fluff' ? sin(b.t * 1.3) * 9 - Math.abs(blow) * 7 + 2 : 24 + cos(b.t * 5.2) * 15;
        if (b.kind === 'fluff' && (b.x < -40 || b.x > place.w + 40)) b.life = 0;
      } else if (b.kind === 'drop') { b.vy += 620 * dt; if (b.y > b.ground) b.life = 0; }
      else if (b.kind === 'spark') { b.vy += 90 * dt; b.vx *= 0.985; }
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    for (const c of this.clouds) {
      c.t += dt;
      if (c.t > 0.4 && c.t < 2) for (let i = 0; i < 2; i++) { const x = c.x + (Math.random() - 0.5) * c.wide * 1.5; bits.push({ x, y: c.y - c.top + 8, vx: this.wind.at(c.x, this.t) * 40, vy: 60, ground: c.y + (Math.random() - 0.5) * 26, t: 0, life: 3, color: '#8fd0ff', r: 1.5 + Math.random(), kind: 'drop' }); }
    }
    this.clouds = this.clouds.filter(c => c.t < 2.8);
    this.bits = bits.filter(b => b.life > 0);
  }

  /* ---------- how it looks ---------- */

  private draw() {
    const { ctx, dpr, studio, pen } = this, { place, light } = this.scene!;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    studio.behind = false;
    /* Only what is on the screen. */
    const box = this.canvas.getBoundingClientRect(), top = this.running ? -box.top - 40 : -1e9, bottom = this.running ? window.innerHeight - box.top + 400 : 1e9;

    this.shine(ctx, place, light);
    const movers = [...this.animals, ...this.own].sort((a, b) => a.y - b.y);
    let next = 0;
    for (const thing of this.things) {
      while (next < movers.length && movers[next]!.y <= thing.y) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); movers[next++]!.draw(pen); }
      if (thing.y < top || thing.y > bottom) continue;
      this.stand(thing);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    while (next < movers.length) movers[next++]!.draw(pen);

    for (const b of this.bits) {
      const fade = min(1, b.life / 0.8);
      ctx.globalAlpha = fade * (b.kind === 'fluff' ? 0.85 : b.kind === 'drop' ? 0.8 : 1);
      if (b.kind === 'leaf') { ctx.fillStyle = studio.shade(b.color); ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * (0.35 + 0.4 * Math.abs(sin(b.t * 3))), b.y >= b.ground ? 0 : b.t * 1.7, 0, TAU); ctx.fill(); }
      else if (b.kind === 'fluff') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = -PI + (i / 5) * PI; ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + cos(a) * 4, b.y + sin(a) * 4); } ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + 0.6, b.y + 5); ctx.stroke(); }
      else if (b.kind === 'drop') { ctx.strokeStyle = b.color; ctx.lineWidth = b.r; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.012, b.y - min(11, b.vy * 0.03)); ctx.stroke(); }
      else { ctx.fillStyle = b.color; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + b.t * 2, q = i % 2 ? b.r * 0.4 : b.r * 1.5; ctx.lineTo(b.x + cos(a) * q, b.y + sin(a) * q); } ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    for (const c of this.clouds) {
      const a = min(1, c.t / 0.4, (2.8 - c.t) / 0.6), y = c.y - c.top;
      ctx.globalAlpha = 0.95 * max(0, a);
      for (const [color, dy] of [['#b9cfe6', 4], ['#eef6ff', 0]] as const) { ctx.fillStyle = studio.shade(color); ctx.beginPath(); for (const [dx, up, r] of [[-0.5, 0, 0.3], [-0.16, -0.18, 0.42], [0.24, -0.1, 0.36], [0.54, 0.04, 0.26], [0, 0.1, 0.36]] as const) { const cx = c.x + dx * c.wide, cy = y + dy + up * c.wide * 0.8, q = r * c.wide * 0.86; ctx.moveTo(cx + q, cy); ctx.ellipse(cx, cy, q, q * 0.74, 0, 0, TAU); } ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    this.lamps(ctx, place, light);
    if (!this.running && studio.behind) this.draw();
  }

  /** Gusts, seen as light that runs over the grass. */
  private shine(ctx: CanvasRenderingContext2D, { h, horizon }: Place, light: Light) {
    if (light === 'night' || !this.running) return;
    for (const g of this.wind.gusts) {
      const x = this.wind.front(g, this.t) - this.wind.from * g.wide * 0.4, band = ctx.createLinearGradient(x - g.wide * 0.7, 0, x + g.wide * 0.7, 0), a = floor(38 * g.force).toString(16).padStart(2, '0');
      band.addColorStop(0, '#f6ffc800'); band.addColorStop(0.5, `#f6ffc8${a}`); band.addColorStop(1, '#f6ffc800');
      ctx.fillStyle = band; ctx.save(); ctx.beginPath(); ctx.rect(0, horizon + 34, 1e5, h); ctx.clip(); ctx.transform(1, 0, -0.35 * this.wind.from, 1, 0.35 * this.wind.from * (horizon + h) / 2, 0); ctx.fillRect(x - g.wide * 0.7, horizon, g.wide * 1.4, h - horizon); ctx.restore();
    }
  }

  private stand(o: Thing) {
    const { ctx, dpr } = this, sprite = o.sprite() ?? o.last;
    if (!sprite) return;
    o.last = sprite;
    let k = o.s;
    if (o.born !== null) { const u = min(1, max(0, o.born / (o.leaving ? 0.7 : 0.8))); k *= o.leaving ? 1 - u * u : u < 1 ? 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2 : 1; if (k <= 0.01) return; }
    if (o.shadow) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = o.kind === 'tree' ? 0.18 : 0.15; ctx.fillStyle = '#0b2a17'; ctx.beginPath(); ctx.ellipse(o.x - o.shadow * 0.12, o.y + 1, o.shadow * k / o.s, o.shadow * 0.26 * k / o.s, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    const lean = o.bend * 0.42, { img, x, y, w, h } = sprite;
    if (o.kind !== 'tree') {
      /* Pushed sideways at the top, and a little shorter when it bends far. */
      ctx.setTransform(k, 0, -lean * k, k * (1 - min(0.16, lean * lean * 0.5)), o.x * dpr, o.y * dpr);
      ctx.drawImage(img, -x, -y);
      return;
    }
    /* A tree bends more towards the top, and its leaves tremble, so it is drawn in thin slices. */
    const slice = max(5, Math.round(7 * dpr)), gust = Math.abs(this.wind.at(o.x, this.t)), shake = this.running ? (0.35 + gust * 2.2) * dpr : 0;
    for (let at = 0; at < h; at += slice) {
      const up = max(0, (y - at) / y), move = lean * y * 0.7 * up ** 1.8 + (sin(this.t * 2.6 + at * 0.021 + o.phase) + 0.6 * sin(this.t * 5.7 + at * 0.05 + o.phase * 2)) * shake * up;
      ctx.setTransform(k, 0, 0, k, o.x * dpr + move * k, o.y * dpr);
      const height = min(slice + 1, h - at);
      ctx.drawImage(img, 0, at, w, height, -x, at - y, w, height);
    }
  }

  /** Windows, the lamp and fireflies shine when it gets dark. */
  private lamps(ctx: CanvasRenderingContext2D, { cottage, bench }: Place, light: Light) {
    const { lamp } = LOOKS[light];
    if (!lamp) return;
    const glow = (x: number, y: number, r: number, a: number, core = 0) => { const g = ctx.createRadialGradient(x, y, core, x, y, r); g.addColorStop(0, `rgb(255 224 130 / ${a})`); g.addColorStop(0.35, `rgb(255 205 100 / ${a * 0.36})`); g.addColorStop(1, 'rgb(255 190 80 / 0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
    const pane = (x: number, y: number, w: number, h: number, s: Place['cottage']) => { ctx.fillStyle = `rgb(255 222 120 / ${0.9 * lamp})`; ctx.fillRect(s.x + x * s.s, s.y + y * s.s, w * s.s, h * s.s); };
    for (const x of [-50, 26]) { pane(x + 1, -39, 14, 16, cottage); glow(cottage.x + (x + 8) * cottage.s, cottage.y - 31 * cottage.s, 46 * cottage.s, 0.5 * lamp); }
    if (bench) { pane(61, -117, 14, 14, bench); glow(bench.x + 68 * bench.s, bench.y - 109 * bench.s, 92 * bench.s, 0.62 * lamp); ctx.save(); ctx.translate(bench.x + 60 * bench.s, bench.y); ctx.scale(1, 0.26); glow(0, 0, 120 * bench.s, 0.3 * lamp); ctx.restore(); }
    for (const f of this.fireflies) { const a = this.running ? max(0, sin(this.t * 1.1 + f.f * 3)) : 0.7, x = f.x + sin(this.t * 0.5 + f.f) * 34, y = f.y - 26 + cos(this.t * 0.7 + f.f * 2) * 18; if (a > 0.03) { glow(x, y, 13, 0.85 * a); ctx.fillStyle = `rgb(255 250 200 / ${a})`; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill(); } }
  }
}

/** How high each size reaches, and how wide its shadow is. */
export const PLANT_TOP: Record<Size, number> = { flower: 104, bush: 112, tree: 232, giant: 322 };
/** Soil around a bush or a tree. That of flowers grows with them. */
const BED: Record<Size, number> = { flower: 0, bush: 90, tree: 48, giant: 66 };
const SHADE: Record<Size, number> = { flower: 20, bush: 66, tree: 58, giant: 88 };

/** Dry plants look faded and a little yellow. */
function shadeDry(r: number, g: number, b: number) {
  const known = new Map<string, string>();
  return (color: string) => {
    let out = known.get(color);
    if (out) return out;
    const hex = color.length === 4 ? color.replace(/[^#]/g, '$&$&') : color, n = parseInt(hex.slice(1, 7), 16), red = n >> 16, green = (n >> 8) & 255, blue = n & 255, grey = red * 0.3 + green * 0.59 + blue * 0.11;
    known.set(color, (out = `rgb(${Math.round(mix(mix(red, grey, 0.45), 201, 0.2) * r)} ${Math.round(mix(mix(green, grey, 0.45), 178, 0.2) * g)} ${Math.round(mix(mix(blue, grey, 0.45), 120, 0.2) * b)})`));
    return out;
  };
}
