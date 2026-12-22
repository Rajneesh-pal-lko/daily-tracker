import type { ReactNode } from 'react';
import { circle, from, leaf, mix, petal, random, ring } from './draw';
import type { Art } from './Trees';

const STEM = '#3f9150', LEAF = '#4fae5f', LEAF_LIGHT = '#7ccb78';

/** A stem with leaves and something on top. `head` draws round 0, 0. */
function Stem({ g, seed, tall, thick = 3.4, leaves = 4, long = 26, wide = 0.3, head }: Art & { tall: number; thick?: number; leaves?: number; long?: number; wide?: number; head: (open: number, rnd: () => number) => ReactNode }) {
  const rnd = random(seed), h = tall * mix(0.4, 1, Math.sqrt(g)) * mix(0.92, 1.06, rnd()), lean = (rnd() - 0.5) * 12, open = from(g, 0.15, 0.85);
  const at = (v: number) => lean * v * v;
  const list = Array.from({ length: leaves }, (_, i) => { const v = 0.12 + (i / leaves) * 0.6, side = i % 2 ? 1 : -1, s = from(g, i * 0.1 - 0.15, i * 0.1 + 0.2); return { x: at(v), y: -h * v, a: side > 0 ? -0.62 : Math.PI + 0.62, L: long * s * mix(1.05, 0.7, i / leaves), side }; });
  return (
    <>
      <path d={`M0 2Q0 ${-h * 0.5} ${lean} ${-h}`} stroke={STEM} strokeWidth={mix(2, thick, g)} fill="none" strokeLinecap="round" />
      <path fill={LEAF} d={list.map(l => leaf(l.x, l.y, l.L, l.a, wide)).join('')} />
      <path fill={LEAF_LIGHT} d={list.map(l => leaf(l.x, l.y - 0.6, l.L * 0.9, l.a - l.side * 0.07, wide * 0.42)).join('')} />
      <g transform={`translate(${lean.toFixed(1)} ${(-h).toFixed(1)}) scale(${mix(0.42, 1, open).toFixed(2)})`}>{head(open, rnd)}</g>
    </>
  );
}

export const Sunflower = (p: Art) => (
  <Stem {...p} tall={108} thick={5} leaves={5} long={30} wide={0.42} head={open => (
    <>
      <path fill="#f19a1a" d={ring(0, 0, mix(13, 27, open), 14, 0.3, 0.2, leaf)} /><path fill="#ffc42b" d={ring(0, 0, mix(12, 25, open), 14, 0.28, 0, leaf)} /><path fill="#ffe07a" d={ring(0, 0, mix(9, 18, open), 14, 0.12, 0, leaf)} />
      <path fill="#5d3519" d={circle(0, 0, 11)} /><path fill="#7d4a23" d={circle(-0.6, -0.8, 8.4)} />
      <path fill="#b57a3d" d={Array.from({ length: 22 }, (_, i) => circle(Math.cos(i * 2.4) * 1.75 * Math.sqrt(i), Math.sin(i * 2.4) * 1.75 * Math.sqrt(i), 0.85)).join('')} />
    </>
  )} />
);

export const Daisy = (p: Art) => (
  <Stem {...p} tall={74} leaves={4} long={18} head={open => (
    <><path fill="#d8dcef" d={ring(0.5, 1, mix(8, 19, open), 15, 0.2, 0.2)} /><path fill="#fff" d={ring(0, 0, mix(8, 18.5, open), 15, 0.2)} /><path fill="#f0a51d" d={circle(0.3, 0.6, 6)} /><path fill="#ffd23f" d={circle(-0.3, -0.4, 5)} /></>
  )} />
);

export const Marigold = (p: Art) => (
  <Stem {...p} tall={66} leaves={6} long={18} wide={0.24} head={(open, rnd) => {
    const s = mix(0.6, 1, open), hot = rnd() > 0.5, [a, b, c, d] = hot ? ['#c9500f', '#ee7a16', '#ff9f2b', '#ffc966'] : ['#d98a0b', '#f7b21c', '#ffd040', '#ffe88c'];
    return <><path fill={a} d={ring(0, 1, 17 * s, 13, 0.34, 0.2)} /><path fill={b} d={ring(0, 0, 15 * s, 12, 0.36)} /><path fill={c} d={ring(0, -0.5, 11 * s, 10, 0.4, 0.3)} /><path fill={d} d={ring(0, -1, 7 * s, 8, 0.42)} /><path fill={b} d={circle(0, -1, 2.2 * s)} /></>;
  }} />
);

export const Tulip = (p: Art) => (
  <Stem {...p} tall={78} leaves={3} long={46} wide={0.16} head={(open, rnd) => {
    const [dark, mid, light] = [['#b3224f', '#e5406f', '#ff8fae'], ['#c4581a', '#f5812f', '#ffbd7d'], ['#7b2fa0', '#a653cc', '#d79bf0'], ['#c9940f', '#f8c62c', '#ffe68a']][Math.floor(rnd() * 4)]!, w = mix(0.24, 0.36, open);
    return <><path fill={dark} d={petal(-3, 6, 27, -1.9, w) + petal(3, 6, 27, -1.24, w)} /><path fill={mid} d={petal(-5, 6, 27, -1.72, w) + petal(5, 6, 27, -1.42, w)} /><path fill={mid} d={petal(0, 8, 28, -1.57, 0.4)} /><path fill={light} opacity=".85" d={petal(-1.6, 5, 21, -1.62, 0.17)} /></>;
  }} />
);

export const Poppy = (p: Art) => (
  <Stem {...p} tall={84} thick={2.6} leaves={5} long={20} wide={0.2} head={open => {
    const s = mix(0.7, 1, open);
    return <><path fill="#b91f22" d={petal(0, 1, 19 * s, 0.1, 0.72) + petal(0, 1, 19 * s, 3.04, 0.72)} /><path fill="#e5392f" d={petal(0, 2, 20 * s, -1.57, 0.78)} /><path fill="#f8604b" d={petal(0, 0, 17 * s, 1.57, 0.8)} /><path fill="#ff9a80" opacity=".7" d={petal(-2, -2, 14 * s, -1.8, 0.34)} /><path fill="#2b1a2c" d={circle(0, 1.6, 5)} /><path fill="#f4d27a" d={ring(0, 1.6, 6.6, 9, 0.1)} /><path fill="#7f9a4e" d={circle(0, 1.6, 2.4)} /></>;
  }} />
);

export function Lavender({ g, seed }: Art) {
  const rnd = random(seed), stems = Math.round(mix(3, 7, g));
  return (
    <>{Array.from({ length: stems }, (_, i) => {
      const u = stems === 1 ? 0 : (i / (stems - 1)) * 2 - 1, h = 88 * mix(0.45, 1, Math.sqrt(g)) * mix(0.86, 1.08, rnd()) * (1 - Math.abs(u) * 0.14), x = u * 33 * mix(0.6, 1, g), spike = h * mix(0.2, 0.46, from(g, 0.1, 0.9)), at = (v: number) => u * 3 + (x - u * 3) * v * v;
      const beads = Array.from({ length: Math.ceil(spike / 5) }, (_, j) => { const v = j / Math.ceil(spike / 5), y = -h + spike * (1 - v); return { x: at(-y / h), y, w: mix(3.9, 1.7, v) }; });
      return <g key={i}><path d={`M${u * 3} 2Q${u * 3} ${-h * 0.5} ${x} ${-h}`} stroke="#5b9157" strokeWidth="2.2" fill="none" strokeLinecap="round" /><path fill="#6f9f62" d={leaf(at(0.2), -h * 0.2, 20 * from(g, 0, 0.4), u < 0 ? -2.2 : -0.95, 0.12)} />
        <path fill="#6d4fc0" d={beads.map(b => circle(b.x - b.w * 0.6, b.y + 1, b.w * 0.66) + circle(b.x + b.w * 0.6, b.y + 1, b.w * 0.66)).join('')} /><path fill="#9a7fe8" d={beads.map(b => circle(b.x - b.w * 0.55, b.y, b.w * 0.5) + circle(b.x + b.w * 0.3, b.y, b.w * 0.5)).join('')} /><path fill="#cdbcff" d={beads.filter((_, j) => j % 2 === 0).map(b => circle(b.x - b.w * 0.5, b.y - 0.8, b.w * 0.26)).join('')} /></g>;
    })}</>
  );
}
