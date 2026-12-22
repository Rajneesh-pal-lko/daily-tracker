import type { ReactNode } from 'react';
import { circle, from, leaf, mix, random, ring, type Random } from './draw';
import { Foliage, spots, type Art, type Clump, type Greens } from './Trees';

function Bush({ g, seed, id, leaves, children }: Art & { leaves: Greens; children: (at: { x: number; y: number }[], open: number, rnd: Random) => ReactNode }) {
  const rnd = random(seed), k = mix(0.44, 1, Math.sqrt(g));
  const list: Clump[] = Array.from({ length: 15 }, (_, i) => {
    const out = Math.sqrt((i + 0.4) / 15), a = i * 2.39996 + rnd() * 0.4, r = 25 * k * mix(1.15, 0.8, out) * from(g, i * 0.03 - 0.3, i * 0.03 + 0.2);
    const y = -47 * k + Math.sin(a) * 42 * k * out;
    return { out, x: Math.cos(a) * 56 * k * out, y: Math.min(y, -r * 0.75), r };
  });
  const at = spots(list, 2, rnd).sort((a, b) => a.y - b.y), open = from(g, 0.25, 1);
  return <><Foliage list={list} leaves={leaves} id={id} rnd={rnd} />{children(at.filter((_, i) => (i * 7) % at.length < at.length * open), mix(0.6, 1, open), rnd)}</>;
}

const GREEN: Greens = ['#1f6447', '#2b7f53', '#3d9c62', '#68bb79', '#a5dc95'];

export const Rose = (p: Art) => (
  <Bush {...p} leaves={GREEN}>{(at, s, rnd) => at.map((f, i) => {
    const r = 8.4 * s * mix(0.8, 1.15, rnd());
    return <g key={i}><path fill="#a81f45" d={ring(f.x, f.y + 0.6, r, 6, 0.55, rnd())} /><path fill="#dc3a63" d={ring(f.x, f.y, r * 0.86, 5, 0.6, rnd())} /><path fill="#f7708f" d={ring(f.x - 0.4, f.y - 0.6, r * 0.56, 5, 0.6, rnd())} /><path fill="#b9264e" d={circle(f.x, f.y - 0.4, r * 0.2)} /></g>;
  })}</Bush>
);

export const Hydrangea = (p: Art) => (
  <Bush {...p} leaves={['#24644f', '#2f7f5d', '#43996c', '#6cb884', '#a7d9a0']}>{(at, s, rnd) => at.filter((_, i) => i % 2 === 0).map((f, i) => {
    const r = 15 * s * mix(0.85, 1.1, rnd()), [dark, mid, light] = [['#4b64c8', '#7a93ea', '#b9c9ff'], ['#8353c2', '#ab7fe2', '#dcc4ff'], ['#c2559b', '#e685bd', '#ffc9e4']][i % 3]!;
    const heads = Array.from({ length: 13 }, (_, j) => { const d = r * 0.9 * Math.sqrt((j + 0.3) / 13), a = j * 2.4; return { x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d * 0.9 }; });
    return <g key={i}><path fill={dark} d={circle(f.x + 0.6, f.y + 1.6, r)} /><path fill={mid} d={heads.map(h => circle(h.x, h.y, r * 0.27)).join('')} /><path fill={light} d={heads.filter(h => h.y < f.y + 1 && h.x < f.x + r * 0.4).map(h => ring(h.x - 0.5, h.y - 0.6, r * 0.25, 4, 0.5, rnd())).join('')} /></g>;
  })}</Bush>
);

export const Jasmine = (p: Art) => (
  <Bush {...p} leaves={['#1c5c43', '#27774f', '#38935d', '#5fb374', '#9bd792']}>{(at, s, rnd) => {
    const turn = at.map(() => rnd());
    return <><path fill="#cfe3d2" d={at.map((f, i) => ring(f.x + 0.7, f.y + 1, 9.4 * s, 5, 0.32, turn[i])).join('')} /><path fill="#fff" d={at.map((f, i) => ring(f.x, f.y, 9 * s, 5, 0.32, turn[i])).join('')} /><path fill="#ffd34d" d={at.map(f => circle(f.x, f.y, 1.9 * s)).join('')} /></>;
  }}</Bush>
);

export const Berry = (p: Art) => (
  <Bush {...p} leaves={['#2c6a3b', '#3c8646', '#55a354', '#84c26a', '#bfe28d']}>{(at, s) => {
    const berries = at.flatMap(f => [[0, 0], [6.6, 2.6], [1.6, 7]].map(([x = 0, y = 0]) => ({ x: f.x + x * s, y: f.y + y * s })));
    return <><path fill="#8e1a3a" d={berries.map(b => circle(b.x + 0.5, b.y + 0.8, 4.5 * s)).join('')} /><path fill="#e2355a" d={berries.map(b => circle(b.x, b.y, 4.1 * s)).join('')} /><path fill="#ffb3c1" d={berries.map(b => circle(b.x - 1.3, b.y - 1.4, 1.2 * s)).join('')} /></>;
  }}</Bush>
);

export function Fern({ g, seed }: Art) {
  const rnd = random(seed), count = Math.round(mix(5, 15, g)), k = mix(0.4, 1, Math.sqrt(g));
  const fronds = Array.from({ length: count }, (_, i) => {
    const u = (i / (count - 1)) * 2 - 1, L = 112 * k * mix(0.82, 1.08, rnd()), reach = u * L * 0.86, rise = -L * mix(0.95, 0.42, Math.abs(u) ** 1.5), cx = reach * 0.35, cy = rise * 1.12;
    let d = '';
    for (let j = 1; j <= 14; j++) {
      const t = j / 14.5, x = 2 * t * (1 - t) * cx + t * t * reach, y = 2 * t * (1 - t) * cy + t * t * rise, dir = Math.atan2(2 * (1 - t) * cy + 2 * t * (rise - cy), 2 * (1 - t) * cx + 2 * t * (reach - cx)), len = L * 0.2 * Math.sin(Math.PI * mix(0.2, 0.96, t));
      d += leaf(x, y, len, dir + 1.05, 0.24) + leaf(x, y, len, dir - 1.05, 0.24);
    }
    return { d, u, rib: `M0 0Q${cx.toFixed(1)} ${cy.toFixed(1)} ${reach.toFixed(1)} ${rise.toFixed(1)}` };
  }).sort((a, b) => Math.abs(a.u) - Math.abs(b.u));
  return <>{fronds.map((f, i) => <g key={i}><path fill={['#2f7d4a', '#46995a', '#66b56b', '#8acb7d'][i % 4]} d={f.d} /><path d={f.rib} stroke="#c3e29a" strokeWidth="1.8" fill="none" strokeLinecap="round" /></g>)}</>;
}
