import type { Place } from '@/lib/layout';
import { mix } from '../plants/draw';
import { BUTTERFLY_COATS, bee, bird, butterfly, deer, dragonfly, duck, farBird, hedgehog, peacock, rabbit, squirrel } from './animals';
import type { Light } from './light';
import type { Pen } from './pen';

/*
 * What the animals do. Each one lives by a small script, written as a generator: it says what comes next, and
 * gets the time that passed at every step. Chance decides nearly everything, so no visit is like another.
 */
const { random, sin, cos, abs, hypot, min, max, PI } = Math;
const between = (a: number, b: number) => mix(a, b, random());
const pick = <T,>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];
const chance = (p: number) => random() < p;
const ease = (t: number) => t * t * (3 - 2 * t);

type Act = Generator<void, void, number>;
export interface Tree { x: number; y: number; s: number; /** Of the trunk below the leaves. */ trunk: number; height: number }
/** What the animals know about the garden. */
export interface Stage {
  place: Place;
  light: Light;
  trees: Tree[];
  /** Blossoms, to land on. */
  blooms: { x: number; y: number; z: number }[];
  /** Where a bird can sit. */
  perches: { x: number; y: number; z: number }[];
  pointer: { x: number; y: number } | null;
  wind: (x: number) => number;
}

export abstract class Animal {
  x = 0; y = 0; /** Above the ground. */ z = 0;
  dir: 1 | -1 = chance(0.5) ? 1 : -1;
  t = random() * 100;
  gone = false;
  blink = false;
  protected act: Act | null = null;
  protected grown = between(0.92, 1.06);
  private nextBlink = between(1, 4);
  /** For the line under the garden. */
  abstract readonly name: string;
  /** How big its shadow is, or 0 for none. */
  protected shadow = 14;
  protected shy = 0;
  constructor(protected stage: Stage) {}

  protected abstract live(): Act;
  protected abstract show(p: Pen): void;
  protected flee?(): Act;
  private scared = false;

  meet(stage: Stage) { this.stage = stage; }
  get scale() {
    const { place } = this.stage, deep = place.h - place.horizon;
    return mix(0.66, 1.1, min(1, max(0, (this.y - place.horizon) / deep))) * max(0.84, min(1.2, place.unit)) * 1.04 * this.grown;
  }
  step(dt: number) {
    this.t += dt;
    if (this.t > this.nextBlink) { this.blink = !this.blink; this.nextBlink = this.t + (this.blink ? 0.13 : between(1.4, 5)); }
    const { pointer } = this.stage;
    if (this.shy && this.flee && !this.scared && pointer && hypot(pointer.x - this.x, pointer.y - this.y + this.z + 10) < this.shy) { this.scared = true; this.act = this.flee(); }
    this.act ??= this.live();
    if (this.act.next(dt).done) { this.act = null; this.scared = false; }
  }
  draw(p: Pen) {
    const s = this.scale;
    if (this.shadow) p.fade(0.2 * max(0.25, 1 - this.z / 90), () => { p.ctx.fillStyle = '#0b2a17'; p.ctx.beginPath(); p.ctx.ellipse(this.x, this.y, this.shadow * s, this.shadow * s * 0.22, 0, 0, 6.3); p.ctx.fill(); });
    p.at(this.x, this.y - this.z, 0, () => this.show(p), s * this.dir, s);
  }

  /* ---- things they all can do ---- */
  protected *wait(seconds: number, each?: (part: number) => void): Act { for (let t = 0; t < seconds;) { each?.(t / seconds); t += yield; } }
  /** Changes something softly, like how far the head is down. */
  protected *turn(seconds: number, set: (v: number) => void, from: number, to: number): Act { yield* this.wait(seconds, u => set(mix(from, to, ease(u)))); set(to); }
  protected inside(x: number, y: number, room = 1.25) { const { pond } = this.stage.place; return !!pond && ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < room * room; }
  /** A place on the lawn that can be reached without getting wet. */
  protected spot(reach = Infinity, from = 0.12, to = 0.96): { x: number; y: number } {
    const { place } = this.stage, deep = place.h - place.horizon;
    let best = { x: this.x, y: this.y };
    for (let i = 0; i < 24; i++) {
      const x = reach < Infinity ? this.x + between(-reach, reach) : between(20, place.w - 20), y = reach < Infinity ? this.y + between(-reach, reach) * 0.4 : place.horizon + deep * between(from, to);
      if (x < 16 || x > place.w - 16 || y < place.horizon + deep * from || y > place.horizon + deep * to) continue;
      best = { x, y };
      let dry = true;
      for (let k = 1; k <= 10 && dry; k++) dry = !this.inside(mix(this.x, x, k / 10), mix(this.y, y, k / 10));
      if (dry) return best;
    }
    return best;
  }
  protected edge(side = chance(0.5) ? 1 : -1) { return side > 0 ? this.stage.place.w + 60 : -60; }
  /** Moves over the ground. `each` hears how far it went and how fast, from 0 to 1. */
  protected *go(x: number, y: number, speed: number, each: (moved: number, pace: number) => void): Act {
    let pace = 0;
    while (true) {
      const dt = yield, dx = x - this.x, dy = y - this.y, left = hypot(dx, dy);
      if (left < 1.5) break;
      if (abs(dx) > 2) this.dir = dx > 0 ? 1 : -1;
      pace = min(1, pace + dt * 5, max(0.25, left / (speed * 0.22)));
      const by = min(left, speed * pace * this.scale * dt);
      this.x += (dx / left) * by; this.y += (dy / left) * by;
      each(by / this.scale, pace);
    }
    each(0, 0);
  }
}

/* ---------- on the ground ---------- */
export class Squirrel extends Animal {
  readonly name = 'squirrel';
  protected override shy = 74;
  private pose = { step: 0, go: 0, up: 0, nut: false, look: 0, coat: Math.floor(random() * 3) };
  /** Behind a tree or in its leaves. */
  climb = 0;
  constructor(stage: Stage, arrives = false) {
    super(stage);
    const s = this.spot(); this.x = arrives ? this.edge() : s.x; this.y = s.y;
  }
  private *dash(x: number, y: number, speed = 190): Act {
    const p = this.pose;
    if (p.up) yield* this.turn(0.14, v => { p.up = v; }, p.up, 0);
    yield* this.go(x, y, speed, (by, pace) => { p.step += by / 7.5; p.go = pace; this.z = max(0, sin(p.step)) * 6 * pace * this.scale; });
    p.go = 0; this.z = 0;
  }
  protected *live(): Act {
    const p = this.pose;
    while (true) {
      /* Squirrels run in short bursts, and stop to look around in between. */
      const goal = this.spot(between(120, 420)), stops = Math.ceil(random() * 3), fx = this.x, fy = this.y;
      for (let i = 1; i <= stops; i++) {
        yield* this.dash(mix(fx, goal.x, i / stops), mix(fy, goal.y, i / stops));
        yield* this.wait(between(0.2, 0.9), () => { p.look = sin(this.t * 2); });
      }
      const next = random(), tree = pick(this.stage.trees.filter(t => t.trunk * t.s > 34));
      if (next < 0.42) {
        yield* this.turn(0.25, v => { p.up = v; }, 0, 1);
        p.nut = chance(0.75);
        yield* this.wait(between(2.5, 6), () => { p.look = sin(this.t * 0.9) * 0.5; });
        p.nut = false;
        yield* this.wait(between(0.3, 1));
        yield* this.turn(0.2, v => { p.up = v; }, 1, 0);
      } else if (next < 0.66) {
        /* Digs a nut in. */
        const x = this.x;
        yield* this.wait(between(1.2, 2.4), () => { p.look = 1.6; p.step += 0.7; p.go = 0.35; this.x = x + sin(this.t * 26) * 0.5; });
        p.go = 0; p.look = 0;
      } else if (next < 0.88 && tree) yield* this.upTree(tree);
      else if (chance(0.35)) { yield* this.dash(this.edge(), this.y); this.gone = true; return; }
    }
  }
  private *upTree(tree: Tree): Act {
    const side = this.x < tree.x ? -1 : 1, foot = tree.x + side * 7 * tree.s, high = tree.trunk * tree.s;
    yield* this.dash(foot + side * 14, tree.y + 2);
    this.y = tree.y + 1; this.dir = side > 0 ? -1 : 1;
    const p = this.pose;
    for (const [from, to] of [[0, 0.55], [0.55, 1.25]] as const) {
      yield* this.wait((to - from) * high / 120, u => { this.climb = 1; this.x = foot; this.z = mix(from, to, u) * high; p.step += 0.5; p.go = 0.7; });
      yield* this.wait(to < 1 ? between(0.3, 1.2) : between(3, 9), () => { p.go = 0; p.look = sin(this.t * 1.5); this.y = to > 1 ? tree.y - 1 : tree.y + 1; });
    }
    this.climb = -1;
    yield* this.wait(1.2 * high / 120, u => { this.z = 1.25 * high * (1 - u); this.y = this.z > high ? tree.y - 1 : tree.y + 1; p.step += 0.5; p.go = 0.7; });
    this.climb = 0; this.z = 0; p.go = 0;
  }
  protected override *flee(): Act {
    const x = this.stage.pointer?.x ?? 0;
    this.climb = 0; this.pose.nut = false;
    const away = this.spot(320);
    yield* this.dash(this.x + (this.x > x ? 1 : -1) * between(140, 260), away.y, 300);
    yield* this.turn(0.2, v => { this.pose.up = v; }, 0, 1);
    yield* this.wait(between(0.8, 1.6), () => { this.pose.look = sin(this.t * 3) * 0.6; });
    if (this.x < -30 || this.x > this.stage.place.w + 30) this.gone = true;
  }
  protected show(p: Pen) {
    const draw = () => squirrel(p, { ...this.pose, t: this.t, blink: this.blink });
    if (this.climb) p.at(0, 0, -PI / 2 * this.climb, draw, 0.92, 0.92 * this.climb); else draw();
  }
  override draw(p: Pen) { this.shadow = this.climb ? 0 : 14; super.draw(p); }
}

export class Rabbit extends Animal {
  readonly name = 'rabbit';
  protected override shy = 66;
  private pose = { step: 0, go: 0, up: 0, graze: 0, ear: 0, coat: Math.floor(random() * 4) };
  constructor(stage: Stage, arrives = false) {
    super(stage);
    const s = this.spot(); this.x = arrives ? this.edge() : s.x; this.y = s.y; this.grown = chance(0.25) ? 0.68 : between(0.9, 1.08);
  }
  private *hop(x: number, y: number, long = 24, quick = 0.36): Act {
    const p = this.pose;
    if (p.graze) yield* this.turn(0.25, v => { p.graze = v; }, p.graze, 0);
    if (p.up) yield* this.turn(0.2, v => { p.up = v; }, p.up, 0);
    const hops = max(1, Math.round(hypot(x - this.x, y - this.y) / (long * this.scale))), fx = this.x, fy = this.y;
    this.dir = x > fx ? 1 : -1;
    for (let i = 0; i < hops; i++) {
      yield* this.wait(quick, u => { this.x = mix(fx, x, (i + ease(u)) / hops); this.y = mix(fy, y, (i + ease(u)) / hops); this.z = sin(u * PI) * long * 0.34 * this.scale; p.step = (0.5 - u * 2) * -PI; p.go = sin(u * PI); });
      p.go = 0; this.z = 0;
      yield* this.wait(quick * between(0.1, 0.5));
    }
  }
  protected *live(): Act {
    const p = this.pose;
    while (true) {
      const s = this.spot(between(60, 240));
      yield* this.hop(s.x, s.y);
      const next = random();
      if (next < 0.55) {
        yield* this.turn(0.4, v => { p.graze = v; }, 0, 1);
        yield* this.wait(between(2, 6), () => { p.ear = max(0, sin(this.t * 1.3) - 0.8) * 5; });
        yield* this.turn(0.3, v => { p.graze = v; }, 1, 0);
      } else if (next < 0.78) {
        yield* this.turn(0.35, v => { p.up = v; }, 0, 1);
        yield* this.wait(between(1.5, 3.5), () => { p.ear = sin(this.t * 2.4) * 0.6; });
        yield* this.turn(0.3, v => { p.up = v; }, 1, 0);
      } else if (next < 0.86) {
        /* A jump for joy, turning in the air. */
        for (let i = 0; i < 2; i++) { yield* this.wait(0.5, u => { this.z = sin(u * PI) * 26 * this.scale; p.go = sin(u * PI); p.step = u * 6; if (u > 0.5 && i === 0) this.dir = this.x % 2 > 1 ? 1 : -1; }); this.z = 0; p.go = 0; yield* this.wait(0.12); }
      } else if (next > 0.95) { yield* this.hop(this.edge(), this.y, 34, 0.3); this.gone = true; return; }
      else yield* this.wait(between(0.5, 2.5), () => { p.ear = max(0, sin(this.t * 5) - 0.5); });
    }
  }
  protected override *flee(): Act {
    const x = this.stage.pointer?.x ?? 0, side = this.x > x ? 1 : -1, y = this.spot(260).y;
    yield* this.hop(this.x + side * between(150, 280), y, 44, 0.24);
    if (this.x < -30 || this.x > this.stage.place.w + 30) this.gone = true;
  }
  protected show(p: Pen) { rabbit(p, { ...this.pose, t: this.t, blink: this.blink }); }
}

export class Hedgehog extends Animal {
  readonly name = 'hedgehog';
  protected override shy = 46;
  private pose = { step: 0, go: 0, ball: 0, sniff: 0 };
  constructor(stage: Stage, arrives = false) { super(stage); const s = this.spot(); this.x = arrives ? this.edge() : s.x; this.y = s.y; }
  protected *live(): Act {
    const p = this.pose;
    while (true) {
      const s = this.spot(between(60, 260));
      yield* this.go(s.x, s.y, 26, (by, pace) => { p.step += by / 2.6; p.go = pace; p.sniff = max(0, sin(this.t * 2)) * 0.5; });
      yield* this.wait(between(1.5, 4), () => { p.sniff = 0.5 + sin(this.t * 9) * 0.35; });
    }
  }
  /** Rolls up until it is quiet again. */
  protected override *flee(): Act { const p = this.pose; p.go = 0; yield* this.turn(0.22, v => { p.ball = v; }, p.ball, 1); yield* this.wait(between(2, 3.5)); yield* this.turn(0.9, v => { p.ball = v; }, 1, 0); }
  protected show(p: Pen) { hedgehog(p, { ...this.pose, t: this.t, blink: this.blink }); }
}

/** Grazes at the far end of the garden, near the woods. */
export class Deer extends Animal {
  readonly name = 'deer';
  protected override shadow = 34;
  private pose = { step: 0, go: 0, graze: 0, ear: 0 };
  constructor(stage: Stage, private readonly stag = chance(0.4), at?: { x: number; y: number }) {
    super(stage);
    const s = at ?? this.spot(Infinity, 0.03, 0.16); this.x = s.x + between(-10, 10); this.y = s.y; this.grown = at ? 0.66 : 0.98;
    this.pose.graze = chance(0.5) ? 1 : 0;
  }
  protected *live(): Act {
    const p = this.pose;
    while (true) {
      const down = p.graze;
      yield* this.wait(between(3, 8), () => { p.ear = max(0, sin(this.t * 1.7) - 0.7) * 3; });
      yield* this.turn(0.9, v => { p.graze = v; }, down, down ? 0 : 1);
      if (!p.graze && chance(0.6)) { const s = this.spot(between(40, 170), 0.03, 0.18); yield* this.go(s.x, s.y, 34, (by, pace) => { p.step += by / 11; p.go = pace; }); }
    }
  }
  protected show(p: Pen) { deer(p, { ...this.pose, t: this.t, blink: this.blink, stag: this.stag }); }
}

export class Peacock extends Animal {
  readonly name = 'peacock';
  protected override shadow = 26;
  private pose = { step: 0, go: 0, fan: 0, peck: 0 };
  constructor(stage: Stage) { super(stage); const s = this.spot(Infinity, 0.2, 0.8); this.x = s.x; this.y = s.y; this.grown = 0.92; }
  protected *live(): Act {
    const p = this.pose;
    while (true) {
      yield* this.wait(between(0.6, 2));
      if (chance(0.5)) {
        yield* this.turn(1.1, v => { p.fan = v; }, 0, 1);
        yield* this.wait(between(4, 8), () => { if (chance(0.002)) this.dir = this.dir > 0 ? -1 : 1; });
        yield* this.turn(1.3, v => { p.fan = v; }, 1, 0);
      }
      for (let i = 0; i < 3; i++) if (chance(0.6)) { yield* this.turn(0.3, v => { p.peck = v; }, 0, 1); yield* this.wait(0.15); yield* this.turn(0.35, v => { p.peck = v; }, 1, 0); }
      const s = this.spot(between(60, 260), 0.18, 0.86);
      yield* this.go(s.x, s.y, 38, (by, pace) => { p.step += by / 5.5; p.go = pace; });
    }
  }
  protected show(p: Pen) { peacock(p, { ...this.pose, t: this.t, blink: this.blink }); }
}

/** A pair, sometimes with their young in a row behind. */
export class Duck extends Animal {
  readonly name: string;
  protected override shadow = 0;
  private dip = 0;
  private trail: { x: number; y: number }[] = [];
  constructor(stage: Stage, private readonly kind: 'drake' | 'hen' | 'duckling', private readonly after?: Duck, private readonly behind = 30) {
    super(stage);
    this.name = kind === 'duckling' ? 'duckling' : 'duck';
    const { pond } = stage.place, a = random() * 6.3;
    this.x = pond!.x + cos(a) * pond!.rx * 0.5; this.y = pond!.y + sin(a) * pond!.ry * 0.5; this.grown = kind === 'duckling' ? 0.55 : 0.94;
    if (after) { this.x = after.x; this.y = after.y; }
  }
  private *swim(x: number, y: number, speed = 17): Act { yield* this.go(x, y, speed, () => { this.trail.unshift({ x: this.x, y: this.y }); this.trail.length = min(this.trail.length, 400); }); }
  protected *live(): Act {
    while (true) {
      const { pond } = this.stage.place;
      if (!pond) return;
      if (this.after) {
        yield;
        const lead = this.after, gap = this.behind * this.scale;
        let far = 0, at: { x: number; y: number } | undefined;
        for (let i = 1; i < lead.trail.length && far < gap; i++) { far += hypot(lead.trail[i]!.x - lead.trail[i - 1]!.x, lead.trail[i]!.y - lead.trail[i - 1]!.y); at = lead.trail[i]; }
        if (at && far >= gap) { const dx = at.x - this.x; if (abs(dx) > 0.1) this.dir = dx > 0 ? 1 : -1; this.x += dx * 0.12; this.y += (at.y - this.y) * 0.12; }
        continue;
      }
      const a = random() * 6.3, r = between(0.2, 0.68);
      yield* this.swim(pond.x + cos(a) * pond.rx * r, pond.y + sin(a) * pond.ry * r);
      if (chance(0.5)) { yield* this.turn(0.35, v => { this.dip = v; }, 0, 1); yield* this.wait(between(0.6, 1.6)); yield* this.turn(0.35, v => { this.dip = v; }, 1, 0); }
      yield* this.wait(between(0.5, 3));
    }
  }
  protected show(p: Pen) {
    p.fade(0.45, () => { const { ctx } = p; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; for (const k of [0, 0.5]) { const u = (this.t * 0.4 + k) % 1; ctx.globalAlpha = 0.4 * (1 - u); ctx.beginPath(); ctx.ellipse(0, 1, 17 + u * 14, 3 + u * 3, 0, 0, 6.3); ctx.stroke(); } });
    p.at(0, sin(this.t * 1.8) * 0.5, 0, () => duck(p, { dip: this.dip, t: this.t, look: sin(this.t * 0.8), blink: this.blink, kind: this.kind }));
  }
}

/* ---------- in the air ---------- */
export class Bird extends Animal {
  readonly name = 'bird';
  protected override shy = 60;
  protected override shadow = 8;
  private pose = { flying: 0, flap: 0, peck: 0, look: 0, hop: 0, coat: Math.floor(random() * 5) };
  constructor(stage: Stage, arrives = false) {
    super(stage);
    this.grown = between(0.86, 1);
    if (arrives) { this.x = this.edge(); this.y = stage.place.horizon + between(60, 200); this.z = between(120, 260); }
    else { const s = this.rest(); this.x = s.x; this.y = s.y; this.z = s.z; }
  }
  private rest(): { x: number; y: number; z: number } { const perch = chance(0.45) ? pick(this.stage.perches) : undefined; return perch ?? { ...this.spot(), z: 0 }; }
  private *fly(to: { x: number; y: number; z: number }): Act {
    const p = this.pose, { x, y, z } = this, far = hypot(to.x - x, to.y - y - to.z + z), seconds = max(0.7, far / between(190, 250)), arc = min(130, far * 0.32) + 20;
    this.dir = to.x > x ? 1 : -1; p.flying = 1; p.peck = 0;
    yield* this.wait(seconds, u => {
      const e = u < 0.12 ? u * u / 0.24 : u > 0.86 ? 1 - (1 - u) ** 2 / 0.28 : 0.06 + (u - 0.12) * (0.87 / 0.74);
      this.x = mix(x, to.x, e); this.y = mix(y, to.y, e); this.z = mix(z, to.z, ease(e)) + sin(e * PI) * arc;
      /* Small birds beat their wings a few times, and then glide a little. */
      p.flap += u > 0.8 || u < 0.2 || sin(this.t * 7) > -0.2 ? 0.62 : 0.02;
    });
    p.flying = 0; this.x = to.x; this.y = to.y; this.z = to.z;
  }
  protected *live(): Act {
    const p = this.pose;
    if (this.x < -20 || this.x > this.stage.place.w + 20 || this.z > 100) yield* this.fly(this.rest());
    while (true) {
      const perched = this.z > 4;
      for (let i = Math.ceil(random() * (perched ? 4 : 8)); i > 0; i--) {
        yield* this.wait(between(0.2, 1.1), () => { p.look = sin(this.t * 1.9) > 0 ? 1 : -1; });
        if (perched) { if (chance(0.4)) this.dir = this.dir > 0 ? -1 : 1; continue; }
        if (chance(0.5)) for (let k = Math.ceil(random() * 3); k > 0; k--) { yield* this.turn(0.09, v => { p.peck = v; }, 0, 1); yield* this.turn(0.12, v => { p.peck = v; }, 1, 0); }
        else { const s = this.spot(40), x = this.x, y = this.y; this.dir = s.x > x ? 1 : -1; for (const [a, b] of [[0, 0.5], [0.5, 1]] as const) { yield* this.wait(0.17, u => { this.x = mix(x, s.x, mix(a, b, u)); this.y = mix(y, s.y, mix(a, b, u)); this.z = sin(u * PI) * 7 * this.scale; p.hop = sin(u * PI); }); this.z = 0; p.hop = 0; yield* this.wait(0.06); } }
      }
      if (chance(0.16)) { yield* this.fly({ x: this.edge(), y: this.y, z: between(140, 280) }); this.gone = true; return; }
      yield* this.fly(this.rest());
    }
  }
  protected override *flee(): Act { yield* this.fly(chance(0.4) ? { x: this.edge(), y: this.y, z: between(140, 280) } : this.rest()); if (this.x < -30 || this.x > this.stage.place.w + 30) this.gone = true; }
  protected show(p: Pen) { p.at(0, 0, 0, () => bird(p, { ...this.pose, t: this.t, blink: this.blink })); }
}

export class Butterfly extends Animal {
  readonly name = 'butterfly';
  protected override shadow = 5;
  private open = 1;
  private turnBy = 0;
  private readonly coat = Math.floor(random() * BUTTERFLY_COATS);
  constructor(stage: Stage) { super(stage); const s = this.spot(); this.x = s.x; this.y = s.y; this.z = between(20, 70); this.grown = between(0.62, 0.86); }
  protected *live(): Act {
    while (true) {
      const bloom = pick(this.stage.blooms), far = !bloom || chance(0.25) ? { ...this.spot(260), z: between(25, 80) } : bloom, { x, y, z } = this, seconds = max(1.2, hypot(far.x - x, far.y - y) / between(46, 78)), a = random() * 6, wild = min(34, seconds * 10);
      this.dir = 1;
      yield* this.wait(seconds, u => {
        const loose = sin(u * PI), px = this.x;
        this.x = mix(x, far.x, ease(u)) + (sin(this.t * 2.1 + a) * wild + sin(this.t * 5.3) * 7) * loose + this.stage.wind(this.x) * 26 * loose;
        this.y = mix(y, far.y, ease(u)); this.z = mix(z, far.z, ease(u)) + (18 + sin(this.t * 3.7 + a) * 13 + sin(this.t * 9) * 5) * loose;
        this.open = abs(cos(this.t * 15)); this.turnBy = mix(this.turnBy, max(-0.9, min(0.9, (this.x - px) * 0.5)), 0.15);
      });
      if (far !== bloom) continue;
      /* Resting on a flower, it opens and closes its wings slowly. */
      yield* this.wait(between(2, 6), () => { this.open = 0.5 + 0.48 * sin(this.t * 2.2); this.turnBy *= 0.96; this.x = far.x; });
    }
  }
  protected show(p: Pen) { butterfly(p, this.open, this.coat, this.turnBy); }
}

export class Bee extends Animal {
  readonly name = 'bee';
  protected override shadow = 0;
  constructor(stage: Stage) { super(stage); const s = this.spot(); this.x = s.x; this.y = s.y; this.z = 30; this.grown = between(0.7, 0.9); }
  protected *live(): Act {
    while (true) {
      const to = pick(this.stage.blooms) ?? { ...this.spot(200), z: 20 }, { x, y, z } = this, seconds = max(0.5, hypot(to.x - x, to.y - y) / 120);
      this.dir = to.x > x ? 1 : -1;
      yield* this.wait(seconds, u => { const e = ease(u); this.x = mix(x, to.x, e) + sin(this.t * 6) * 9 * sin(u * PI); this.y = mix(y, to.y, e); this.z = mix(z, to.z + 5, e) + sin(u * PI) * 16 + sin(this.t * 13) * 2; });
      yield* this.wait(between(0.8, 2.6), () => { this.x = to.x + sin(this.t * 4) * 4; this.z = to.z + 5 + sin(this.t * 7) * 2; });
    }
  }
  protected show(p: Pen) { bee(p, this.t); }
}

export class Dragonfly extends Animal {
  readonly name = 'dragonfly';
  protected override shadow = 0;
  constructor(stage: Stage) { super(stage); const { pond } = stage.place; this.x = pond!.x; this.y = pond!.y; this.z = 30; this.grown = 0.86; }
  protected *live(): Act {
    while (true) {
      const { pond } = this.stage.place;
      if (!pond) return;
      const { x, y, z } = this, to = { x: pond.x + between(-1.2, 1.2) * pond.rx, y: pond.y + between(-0.9, 1.1) * pond.ry, z: between(14, 56) };
      this.dir = to.x > x ? 1 : -1;
      yield* this.wait(max(0.25, hypot(to.x - x, to.y - y) / 260), u => { const e = ease(u); this.x = mix(x, to.x, e); this.y = mix(y, to.y, e); this.z = mix(z, to.z, e); });
      yield* this.wait(between(0.6, 2.2), () => { this.z = to.z + sin(this.t * 4) * 1.6; });
    }
  }
  protected show(p: Pen) { dragonfly(p, this.t, -0.12); }
}

/** A flock that crosses the sky behind the mountains. */
export class Flock extends Animal {
  readonly name = 'flock';
  protected override shadow = 0;
  private readonly birds = Array.from({ length: 4 + Math.floor(random() * 6) }, (_, i) => ({ x: -Math.ceil(i / 2) * between(17, 23), y: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * between(6, 9), f: random() * 6 }));
  constructor(stage: Stage) { super(stage); this.x = this.dir > 0 ? -40 : stage.place.w + 40; this.y = between(40, stage.place.horizon * 0.55); }
  override get scale() { return max(0.5, min(1, this.stage.place.unit)) * 0.8; }
  protected *live(): Act {
    const y = this.y;
    while (this.x > -260 && this.x < this.stage.place.w + 260) { const dt = yield; this.x += this.dir * 34 * dt; this.y = y + sin(this.t * 0.4) * 8; }
    this.gone = true;
  }
  protected show(p: Pen) { p.fade(0.65, () => { for (const b of this.birds) p.at(b.x, b.y, 0, () => farBird(p, this.t * 6 + b.f, '#3a4a63')); }); }
}

/* ---------- who comes today ---------- */
/** Animals for one visit. There is always something, and never the same. */
export function visitors(stage: Stage, few: boolean): Animal[] {
  const { pond, w } = stage.place, night = stage.light === 'night', dusk = night || stage.light === 'sunset', out: Animal[] = [];
  const some = (p: number, add: () => Animal) => { if (chance(p)) out.push(add()); };
  const roomy = w > 700 && !few;
  if (!night) { out.push(new Squirrel(stage)); some(roomy ? 0.5 : 0.2, () => new Squirrel(stage)); }
  for (let i = roomy ? 3 : 2; i > 0; i--) some(0.6, () => new Rabbit(stage));
  some(night ? 0.95 : dusk ? 0.7 : 0.3, () => new Hedgehog(stage));
  if (!night) { out.push(new Bird(stage), new Bird(stage)); for (let i = roomy ? 4 : 1; i > 0; i--) some(0.55, () => new Bird(stage)); }
  if (!few) {
    if (chance(roomy ? 0.7 : 0.4)) { const doe = new Deer(stage, false); out.push(doe); some(0.45, () => new Deer(stage, false, { x: doe.x + 40, y: doe.y + 8 })); some(0.35, () => new Deer(stage, true)); }
    if (!night) some(0.5, () => new Peacock(stage));
    if (pond && chance(0.85)) {
      const hen = new Duck(stage, 'hen'); out.push(hen);
      some(0.6, () => new Duck(stage, 'drake'));
      if (chance(0.55)) for (let i = 0, n = 2 + Math.floor(random() * 3); i < n; i++) out.push(new Duck(stage, 'duckling', hen, 24 + i * 13));
    }
    if (pond && !night) some(0.6, () => new Dragonfly(stage));
  }
  if (!night) { for (let i = few ? 1 : 3; i > 0; i--) some(0.75, () => new Bee(stage)); for (let i = few ? 2 : 3; i > 0; i--) some(0.8, () => new Butterfly(stage)); }
  return out;
}
/** Someone new, from outside the garden. */
export function newcomer(stage: Stage): Animal {
  const night = stage.light === 'night';
  if (night) return chance(0.5) ? new Rabbit(stage, true) : new Hedgehog(stage, true);
  const n = random();
  return n < 0.5 ? new Bird(stage, true) : n < 0.68 ? new Flock(stage) : n < 0.86 ? new Rabbit(stage, true) : new Squirrel(stage, true);
}
