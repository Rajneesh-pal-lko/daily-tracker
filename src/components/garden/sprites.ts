import { createElement, type ReactNode } from 'react';
import type { Plant, Size } from '@/lib/species';
import { from, mix } from '../plants/draw';
import { DRAW, SPROUT, Seed, Sprout } from '../plants/PlantArt';
import { paint, type Shade } from './paint';

/** A drawing kept as a picture. Its foot is at x, y from the top left corner, all in screen pixels. */
export interface Sprite { img: HTMLCanvasElement; x: number; y: number; w: number; h: number }
/** Space around the foot of each size: left and right, up, and down. */
const BOX: Record<Size, [number, number, number]> = { flower: [48, 146, 12], bush: [104, 136, 16], tree: [146, 262, 18], giant: [196, 352, 20] };
/** Growing plants are drawn again at each of this many steps. */
const STEPS = 40;
/** The most to keep, in pixels: about 100 MB. */
const KEEP = 25e6;

const kept = new Map<string, Sprite>();
let pixels = 0;

/** Turns a drawing into a picture. */
function make(key: string, [side, up, down]: readonly [number, number, number], scale: number, shade: Shade, node: () => ReactNode, classes?: Record<string, string>): Sprite | null {
  const w = Math.ceil(side * 2 * scale), h = Math.ceil((up + down) * scale), img = document.createElement('canvas');
  img.width = Math.max(1, w); img.height = Math.max(1, h);
  const ctx = img.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(scale, 0, 0, scale, w / 2, up * scale);
  paint(ctx, node(), shade, classes);
  const sprite = { img, x: w / 2, y: up * scale, w, h };
  kept.set(key, sprite);
  pixels += w * h;
  /* The ones that were not used for the longest time go first. */
  if (pixels > KEEP) for (const [old, { w: a, h: b }] of kept) { kept.delete(old); pixels -= a * b; if (pixels < KEEP * 0.8) break; }
  return sprite;
}

/** Makes pictures in one light and for one kind of screen, only as long as there is time in this frame. */
export class Studio {
  /** Milliseconds left in this frame. */
  time = Infinity;
  /** Something could not be made yet. */
  behind = false;
  constructor(private readonly light: string, readonly shade: Shade, readonly dry: Shade, readonly dpr: number, private readonly classes: Record<string, string>) {}

  get(name: string, box: readonly [number, number, number], scale: number, node: () => ReactNode, thirsty = false): Sprite | null {
    const size = Math.round(scale * this.dpr * 100) / 100, key = `${this.light} ${size} ${thirsty ? 'dry ' : ''}${name}`, have = kept.get(key);
    if (have) { kept.delete(key); kept.set(key, have); return have; }
    if (this.time <= 0) { this.behind = true; return null; }
    const begun = performance.now(), made = make(key, box, size, thirsty ? this.dry : this.shade, node, this.classes);
    this.time -= performance.now() - begun;
    return made;
  }

  /** A plant from a seed (0) to full bloom (1). */
  plant(plant: Plant, size: Size, grown: number, seed: number, scale: number, thirsty = false): Sprite | null {
    const step = Math.ceil(grown * STEPS) / STEPS;
    return this.get(`${plant} ${step} ${seed}`, BOX[size], scale, () => (step <= 0 ? createElement(Seed) : step < 0.08 ? createElement(Sprout, { s: mix(0.7, 1.1, step / 0.08) * SPROUT[size] }) : createElement(DRAW[plant], { g: from(step, 0.08, 1), seed, id: 'g' })), thirsty);
  }
}
