import { memo, useId, type ReactNode } from 'react';
import { SPECIES, type Plant, type Size } from '@/lib/species';
import { Berry, Fern, Hydrangea, Jasmine, Rose } from './Bushes';
import { circle, from, leaf, mix, random } from './draw';
import { Daisy, Lavender, Marigold, Poppy, Sunflower, Tulip } from './Flowers';
import { Banyan, Birch, Blossom, Gulmohar, Mango, Maple, Orange, Palm, Pine, Willow, Wisteria, type Art } from './Trees';

export const DRAW: Record<Plant, (p: Art) => ReactNode> = {
  sunflower: Sunflower, tulip: Tulip, lavender: Lavender, poppy: Poppy, marigold: Marigold, daisy: Daisy,
  rose: Rose, hydrangea: Hydrangea, jasmine: Jasmine, berry: Berry, fern: Fern,
  blossom: Blossom, orange: Orange, wisteria: Wisteria, maple: Maple, birch: Birch,
  mango: Mango, gulmohar: Gulmohar, banyan: Banyan, pine: Pine, willow: Willow, palm: Palm,
};

/*
 * The space a plant gets, and where each one of the same kind stands: sideways, towards the viewer,
 * and how big.
 */
export const PLOTS: Record<Size, { w: number; h: number; at: [number, number, number][] }> = {
  flower: { w: 180, h: 178, at: [[0, 2, 1], [-38, -1, 0.92], [37, 0, 0.94], [-19, -13, 0.88], [20, -14, 0.9], [-60, -9, 0.84], [60, -10, 0.86], [-40, -21, 0.8], [42, -22, 0.8]] },
  bush: { w: 250, h: 162, at: [[0, 0, 1], [-72, -7, 0.72], [70, -8, 0.68]] },
  tree: { w: 250, h: 262, at: [[0, 0, 1], [-78, -7, 0.52], [80, -9, 0.46]] },
  giant: { w: 340, h: 352, at: [[0, 0, 1], [-112, -8, 0.42], [116, -9, 0.38]] },
};
/** Soil around a single plant. */
const SOIL: Record<Size, number> = { flower: 34, bush: 66, tree: 46, giant: 62 };

/** So a young tree can be seen from as far away as a young flower. */
export const SPROUT: Record<Size, number> = { flower: 1, bush: 1, tree: 1.4, giant: 1.8 };

export const Seed = () => <><path fill="#c98f4e" d={leaf(-5, -1, 13, -1.05, 0.5)} /><path fill="#f0c98d" d={leaf(-4, -2, 8, -1.05, 0.22)} /></>;
export const Sprout = ({ s }: { s: number }) => <g transform={`scale(${s})`}><path d="M0 2C-2-8 2-16 0-25" stroke="#4a9f57" strokeWidth="4" fill="none" strokeLinecap="round" /><path fill="#5cb765" d={leaf(0, -23, 24, -0.55, 0.36)} /><path fill="#82d07d" d={leaf(0, -20, 23, Math.PI + 0.6, 0.36)} /></g>;

/** How big flowers of each size are drawn here. */
const BLOOM = [0.42, 0.66, 0.94, 1.12];
/** Different drawings of the same flower. */
const KINDS = 3;

/**
 * One planting: a group of the same plant, each grown from 0 (a seed) to 1 (in full bloom).
 * `grown` lists them from the first planted to the newest. `flowers` says how many of each size stand around them.
 */
export const PlantArt = memo(function PlantArt({ plant, grown, flowers = [], flower = plant, seed = 1, width, thirsty = false }: { plant: Plant; grown: number[]; flowers?: number[]; flower?: Plant; seed?: number; width?: number; thirsty?: boolean }) {
  const id = useId().replace(/\W/g, ''), { size } = SPECIES[plant], { w, h, at } = PLOTS[size], Draw = DRAW[plant], Flower = DRAW[flower];
  const rnd = random(seed + 5), low = h - 16, many = flowers.some(n => n > 0), last = Math.max(0, ...at.slice(0, grown.length).map(p => Math.abs(p[0]))), wide = Math.min(w * 0.44, Math.max(many ? w * 0.4 : 0, last * 1.05 + SOIL[size]));
  const list = grown.slice(0, at.length).map((g, i) => ({ g, i, x: at[i]![0], y: at[i]![1], s: at[i]![2] }));
  const blooms = flowers.flatMap((count, k) => Array.from({ length: count }, (_, j) => {
    const r = random(seed + k * 97 + j * 31), v = Math.sqrt((j + 0.5) / 20), a = seed + k * 2 + j * 2.39996;
    return { k, kind: Math.floor(r() * KINDS), x: Math.cos(a) * v * wide * (size === 'flower' ? 0.95 : 1.1), y: size === 'flower' ? Math.sin(a) * v * 15 - 5 : 3 + Math.abs(Math.sin(a)) * v * 9 };
  }));
  const all = [...list.map(p => ({ ...p, bloom: false as const })), ...blooms.map(b => ({ ...b, bloom: true as const }))].sort((a, b) => a.y - b.y);
  return (
    <svg className={thirsty ? 'plant thirsty' : 'plant'} viewBox={`0 0 ${w} ${h}`} width={width} height={width && (width * h) / w} aria-hidden="true">
      <g transform={`translate(${w / 2} ${low})`}>
        <ellipse cy="2" rx={wide * 1.12} ry={size === 'flower' || size === 'bush' ? 13 : 11} fill="#123c25" opacity=".22" />
        <path fill="#5f3d2a" d={mound(wide, 11, rnd)} /><path fill="#83583d" d={mound(wide * 0.9, 7, rnd)} />
        <path fill="#a77852" d={Array.from({ length: 7 }, () => circle((rnd() - 0.5) * wide * 1.4, (rnd() - 0.5) * 9, 1 + rnd())).join('')} />
        {many && <defs>{Array.from({ length: KINDS }, (_, i) => <g key={i} id={`${id}f${i}`}><Flower g={1} seed={seed + i * 57} id={`${id}g${i}`} /></g>)}</defs>}
        {all.map((p, i) => p.bloom ? <use key={`f${i}`} href={`#${id}f${p.kind}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${(BLOOM[p.k]! * (size === 'flower' ? 1 : 0.7)).toFixed(2)})`} /> : (
          <g key={p.i} transform={`translate(${p.x} ${p.y}) scale(${p.s})`}>
            {p.g <= 0 ? <Seed /> : p.g < 0.08 ? <Sprout s={mix(0.7, 1.1, p.g / 0.08) * SPROUT[size]} /> : <Draw g={from(p.g, 0.08, 1)} seed={seed + p.i * 101} id={`${id}${p.i}`} />}
          </g>
        ))}
        <path fill="#5fae58" d={tufts(wide, rnd)} /><path fill="#8bcf74" d={tufts(wide, rnd)} />
      </g>
    </svg>
  );
}, (a, b) => a.plant === b.plant && a.seed === b.seed && a.width === b.width && a.thirsty === b.thirsty && a.flower === b.flower && a.grown.join() === b.grown.join() && a.flowers?.join() === b.flowers?.join());

const mound = (w: number, h: number, rnd: () => number) => circle(0, 0, 0.1) + `M${-w} 1C${-w * 0.9} ${-h} ${-w * 0.4} ${-h * 1.1 - rnd() * 2} 0 ${-h}C${w * 0.5} ${-h * 1.1 - rnd() * 2} ${w * 0.95} ${-h * 0.9} ${w} 1C${w * 0.8} ${h} ${-w * 0.8} ${h} ${-w} 1z`;
const tufts = (w: number, rnd: () => number) => [-1.02, -0.72, 0.68, 1].map(u => { const x = u * w + (rnd() - 0.5) * 8, y = 7 - Math.abs(u) * 5 + rnd() * 3; return leaf(x, y, 11, -2.1, 0.12) + leaf(x, y, 14, -1.57, 0.11) + leaf(x, y, 10, -1, 0.12); }).join('');
