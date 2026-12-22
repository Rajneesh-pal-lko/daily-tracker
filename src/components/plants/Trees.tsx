import type { ReactNode } from 'react';
import { circle, from, leaf, limb, line, mix, petal, puff, random, ring, type Random } from './draw';

export interface Art { /** How far it has grown, 0 to 1. */ g: number; seed: number; /** Unique on the page, for gradients. */ id: string }

/** From the shadow to the sunny side. */
type Greens = [deep: string, dark: string, mid: string, light: string, glow: string];
interface Clump { x: number; y: number; r: number; /** 0 in the middle, 1 at the edge */ out: number }

interface Crown { leaves: Greens; bark: [string, string]; /** Height of the trunk, and of the middle, half width and half height of the crown. */ trunk: number; y: number; rx: number; ry: number; clumps: number; thick: number }

/** Clumps of leaves spread over an oval, from the middle out. */
function clumps(c: Crown, g: number, rnd: Random): Clump[] {
  const k = mix(0.42, 1, Math.sqrt(g)), rx = c.rx * k, ry = c.ry * k, y0 = -mix(c.trunk * 0.62 + ry * 0.7, c.y, Math.sqrt(g));
  return Array.from({ length: c.clumps }, (_, i) => {
    const out = Math.sqrt((i + 0.4) / c.clumps), a = i * 2.39996 + rnd() * 0.5;
    const swell = from(g, (i / c.clumps) * 0.55 - 0.3, (i / c.clumps) * 0.55 + 0.25);
    return { out, x: Math.cos(a) * rx * out * 0.82, y: y0 + Math.sin(a) * ry * out * 0.82, r: Math.min(rx, ry) * mix(0.52, 0.34, out) * mix(0.9, 1.15, rnd()) * swell };
  });
}

function Foliage({ list, leaves: [deep, dark, mid, light, glow], id, rnd }: { list: Clump[]; leaves: Greens; id: string; rnd: Random }) {
  const ys = list.map(c => c.y), top = Math.min(...ys), low = Math.max(...ys), high = (y: number) => 1 - (y - top) / (low - top || 1);
  /* The clumps at the back come first, so the ones lower down lie over them. */
  const sorted = [...list].sort((a, b) => a.y - b.y), third = Math.ceil(sorted.length / 3);
  const layers = [0, 1, 2].map(i => sorted.slice(i * third, (i + 1) * third));
  const fleck = (dx: number, dy: number, pick: (c: Clump) => boolean) => list.filter(c => pick(c) && c.r > 4).map(c => Array.from({ length: 5 }, () => {
    const a = Math.atan2(dy, dx) + (rnd() - 0.5) * 2.2, d = c.r * mix(0.55, 1.02, rnd());
    return leaf(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, c.r * 0.26, a + (rnd() - 0.5), 0.4);
  }).join('')).join('');
  return (
    <>
      <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={top - 20} y2={low + 20}><stop stopColor={light} /><stop offset=".5" stopColor={mid} /><stop offset="1" stopColor={dark} /></linearGradient></defs>
      {layers.map((layer, i) => (
        <g key={i}>
          <path fill={deep} d={layer.map(c => puff(c.x + c.r * 0.08, c.y + c.r * 0.17, c.r, rnd)).join('')} />
          <path fill={`url(#${id})`} d={layer.map(c => puff(c.x - c.r * 0.05, c.y - c.r * 0.05, c.r * 0.9, rnd)).join('')} />
          <path fill={light} opacity=".75" d={layer.filter(c => high(c.y) > 0.25).map(c => puff(c.x - c.r * 0.26, c.y - c.r * 0.3, c.r * 0.52, rnd, 7)).join('')} />
          <path fill={glow} opacity=".8" d={layer.filter(c => high(c.y) > 0.5 && c.x < 40).map(c => puff(c.x - c.r * 0.36, c.y - c.r * 0.44, c.r * 0.26, rnd, 6)).join('')} />
        </g>
      ))}
      <path fill={deep} opacity=".55" d={fleck(1, 1, c => high(c.y) < 0.7)} />
      <path fill={glow} opacity=".75" d={fleck(-1, -1.2, c => high(c.y) > 0.35)} />
    </>
  );
}

function Trunk({ height, thick, bark: [bark, shade], list, rnd }: { height: number; thick: number; bark: [string, string]; list: Clump[]; rnd: Random }) {
  const lean = (rnd() - 0.5) * height * 0.12, w = thick, limbs = [...list].filter(c => c.r > 3).sort((a, b) => b.y - a.y).slice(0, 7);
  return (
    <>
      <path fill={bark} d={limbs.map((c, i) => limb(lean * 0.8, -height * mix(0.72, 0.98, (i % 3) / 2), w * 0.42, c.x * 0.86, c.y, w * 0.1, c.x > 0 ? 7 : -7)).join('')} />
      <path fill={bark} d={`M${-w * 1.9} 2C${-w * 0.9} ${-height * 0.08} ${-w * 0.95} ${-height * 0.4} ${lean - w * 0.55} ${-height}L${lean + w * 0.55} ${-height}C${w * 1.05} ${-height * 0.4} ${w} ${-height * 0.08} ${w * 2} 2C${w} ${5} ${-w} ${5} ${-w * 1.9} 2z`} />
      <path fill={shade} d={`M${w * 0.15} 4C${w * 0.35} ${-height * 0.2} ${w * 0.3} ${-height * 0.5} ${lean + w * 0.1} ${-height}L${lean + w * 0.55} ${-height}C${w * 1.05} ${-height * 0.4} ${w} ${-height * 0.08} ${w * 2} 2z`} />
      <path stroke={shade} strokeWidth={Math.max(1, w * 0.11)} fill="none" strokeLinecap="round" d={[0.16, 0.34, 0.5].map((p, i) => `M${-w * (0.5 - i * 0.16)} ${-height * p}q${w * 0.12} ${-height * 0.06} 0 ${-height * 0.13}`).join('')} />
    </>
  );
}

/** Places for fruit or flowers, spread over the clumps that face the viewer. */
function spots(list: Clump[], per: number, rnd: Random) {
  return list.flatMap(c => Array.from({ length: per }, () => { const a = rnd() * 6.283, d = c.r * 0.85 * Math.sqrt(rnd()); return { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r: c.r }; })).filter(s => s.r > 5);
}

function Leafy({ g, seed, id, crown, under, children }: Art & { crown: Crown; under?: (list: Clump[], height: number, rnd: Random) => ReactNode; children?: (list: Clump[], rnd: Random) => ReactNode }) {
  const rnd = random(seed), list = clumps(crown, g, rnd), height = crown.trunk * mix(0.5, 1, Math.sqrt(g));
  return (
    <>
      <Trunk height={height} thick={crown.thick * mix(0.4, 1, g)} bark={crown.bark} list={list} rnd={rnd} />
      {under?.(list, height, rnd)}
      <Foliage list={list} leaves={crown.leaves} id={id} rnd={rnd} />
      {children?.(list, rnd)}
    </>
  );
}

const BROWN: [string, string] = ['#8a5b3d', '#6a4230'];

export const Mango = (p: Art) => (
  <Leafy {...p} crown={{ leaves: ['#1f6b45', '#2c8652', '#3fa362', '#6cc37c', '#a9e08f'], bark: BROWN, trunk: 118, y: 208, rx: 128, ry: 104, clumps: 26, thick: 15 }}>{(list, rnd) => {
    const ripe = from(p.g, 0.5, 1), at = spots(list, 1, rnd).filter((_, i) => i % 2 === 0), show = at.slice(0, Math.round(at.length * ripe));
    return (
      <>
        <path stroke="#2c6b3d" strokeWidth="1.6" fill="none" d={show.map(s => `M${s.x} ${s.y - 14}v9`).join('')} />
        <path fill="#ffb52e" d={show.map(s => leaf(s.x - 1, s.y - 7, 19, 1.35, 0.52)).join('')} />
        <path fill="#f0703f" d={show.map(s => leaf(s.x + 1.5, s.y - 5, 15, 1.15, 0.34)).join('')} />
        <path fill="#ffe08a" d={show.map(s => circle(s.x - 2.6, s.y + 0.5, 1.8)).join('')} />
      </>
    );
  }}</Leafy>
);

export const Gulmohar = (p: Art) => (
  <Leafy {...p} crown={{ leaves: ['#2f7a46', '#46964f', '#66b25c', '#93cc6b', '#c6e68b'], bark: ['#9a7258', '#775340'], trunk: 132, y: 200, rx: 142, ry: 78, clumps: 26, thick: 13 }}>{(list, rnd) => {
    const open = from(p.g, 0.3, 1), fire = list.filter(c => c.r > 4).map(c => ({ ...c, r: c.r * mix(0.3, 0.78, open) * (c.y > -170 ? 0.7 : 1) }));
    return open > 0 && (
      <>
        <path fill="#c92c2c" d={fire.map(c => puff(c.x + 2, c.y - c.r * 0.25 + 3, c.r, rnd, 10)).join('')} />
        <path fill="#ef4a33" d={fire.map(c => puff(c.x - 1, c.y - c.r * 0.35, c.r * 0.86, rnd, 10)).join('')} />
        <path fill="#ff7a45" d={fire.map(c => puff(c.x - c.r * 0.28, c.y - c.r * 0.6, c.r * 0.46, rnd, 7)).join('')} />
        <path fill="#ffc04d" d={spots(fire, 3, rnd).map(s => ring(s.x, s.y - 5, 3.6, 4, 0.5, rnd() * 3)).join('')} />
      </>
    );
  }}</Leafy>
);

export const Banyan = (p: Art) => (
  <Leafy {...p} crown={{ leaves: ['#1d5a41', '#28744b', '#3a8f58', '#5fb06c', '#97cf82'], bark: ['#8d7059', '#6b513f'], trunk: 112, y: 188, rx: 152, ry: 84, clumps: 30, thick: 21 }}
    under={(list, height, rnd) => {
      const roots = [-104, -78, -52, -30, 34, 58, 82, 108].filter((_, i) => from(p.g, 0.25 + ((i * 3) % 8) * 0.07, 0.4 + ((i * 3) % 8) * 0.07) > 0);
      const k = mix(0.42, 1, Math.sqrt(p.g));
      return roots.map((x, i) => { const reach = from(p.g, 0.25 + ((i * 3) % 8) * 0.07, 0.6 + ((i * 3) % 8) * 0.05), top = -height * 1.02; return <path key={x} fill={i % 2 ? '#7d624d' : '#8d7059'} d={limb(x * k * 0.9, top, 2.4, x * k + (rnd() - 0.5) * 8, mix(top, 3, reach), reach >= 1 ? 4 : 1.4, 3)} />; });
    }}>{(list, rnd) => <path fill="#d9482f" d={spots(list, 1, rnd).slice(0, Math.round(16 * from(p.g, 0.6, 1))).map(s => circle(s.x, s.y, 3)).join('')} />}</Leafy>
);

export const Blossom = (p: Art) => (
  <Leafy {...p} crown={{ leaves: ['#c85a86', '#e27ba2', '#f59dbd', '#ffc2d6', '#ffe6ee'], bark: ['#6d4a45', '#523433'], trunk: 78, y: 142, rx: 88, ry: 66, clumps: 20, thick: 9 }}>{(list, rnd) => {
    const at = spots(list, 2, rnd), show = at.slice(0, Math.round(at.length * from(p.g, 0.35, 1)));
    return <><path fill="#fff" d={show.map(s => ring(s.x, s.y, 5.4, 5, 0.42, rnd() * 3)).join('')} /><path fill="#f0608f" d={show.map(s => circle(s.x, s.y, 1.5)).join('')} /></>;
  }}</Leafy>
);

export const Orange = (p: Art) => (
  <Leafy {...p} crown={{ leaves: ['#1f6e4f', '#2a8a58', '#3fa866', '#70c67e', '#b0e39a'], bark: BROWN, trunk: 66, y: 136, rx: 78, ry: 72, clumps: 19, thick: 9 }}>{(list, rnd) => {
    const at = spots(list, 1, rnd), show = at.slice(0, Math.round(at.length * from(p.g, 0.45, 1)));
    return <><path fill="#e2701c" d={show.map(s => circle(s.x + 0.8, s.y + 1.2, 7)).join('')} /><path fill="#ff9c2e" d={show.map(s => circle(s.x, s.y, 6.4)).join('')} /><path fill="#ffd08a" d={show.map(s => circle(s.x - 2.2, s.y - 2.4, 1.8)).join('')} /><path fill="#1f6e4f" d={show.map(s => leaf(s.x, s.y - 6, 7, -0.5, 0.35)).join('')} /></>;
  }}</Leafy>
);

export const Maple = (p: Art) => (
  <Leafy {...p} crown={{ leaves: ['#a8321f', '#cf4a26', '#ec6a2e', '#ff9a45', '#ffd07a'], bark: ['#76503f', '#583a30'], trunk: 76, y: 146, rx: 80, ry: 76, clumps: 21, thick: 9 }}>{(_, rnd) => {
    const fallen = Math.round(9 * from(p.g, 0.5, 1));
    return <path fill="#ec6a2e" d={Array.from({ length: fallen }, () => leaf((rnd() - 0.5) * 150, 2 + rnd() * 10, 7, rnd() * 6, 0.5)).join('')} />;
  }}</Leafy>
);

export function Birch(p: Art) {
  return (
    <Leafy {...p} crown={{ leaves: ['#7c9a2c', '#9dba3b', '#bdd253', '#dbe67a', '#f4f5ae'], bark: ['#f1ede4', '#cfc8bb'], trunk: 104, y: 158, rx: 62, ry: 82, clumps: 20, thick: 7 }}
      under={(_, height, rnd) => <path stroke="#4a4541" strokeWidth="1.8" strokeLinecap="round" d={Array.from({ length: 9 }, (_, i) => { const y = -height * (0.08 + i * 0.1), w = 2 + rnd() * 3.5, left = rnd() > 0.5; return left ? `M${-5} ${y}h${w}` : `M${4} ${y}h${-w}`; }).join('')} />} />
  );
}

/** Long hanging strands from a round top: willow and wisteria. */
function Weeping({ g, seed, id, crown, strands, reach, each }: Art & { crown: Crown; strands: number; reach: number; each: (x: number, y: number, t: number, i: number, rnd: Random) => string }) {
  const rnd = random(seed), list = clumps(crown, g, rnd), height = crown.trunk * mix(0.5, 1, Math.sqrt(g)), k = mix(0.42, 1, Math.sqrt(g));
  const [deep, dark, mid, light, glow] = crown.leaves, tones = [dark, mid, light];
  const y0 = Math.max(...list.map(c => c.y)) - crown.ry * k * 0.6;
  const hang = Array.from({ length: strands }, (_, i) => {
    const u = (i + 0.5) / strands * 2 - 1, x = u * crown.rx * k * 0.98 + (rnd() - 0.5) * 6, top = y0 - Math.sqrt(1 - u * u) * crown.ry * k * 0.35;
    const length = Math.min(-top - 6, reach * mix(0.35, 1, g) * mix(0.7, 1.1, rnd()) * (0.75 + 0.35 * Math.abs(u)));
    return { x, top, length, bend: u * 12 + (rnd() - 0.5) * 6, tone: i % 3 };
  });
  return (
    <>
      <Trunk height={height} thick={crown.thick * mix(0.4, 1, g)} bark={crown.bark} list={list} rnd={rnd} />
      <path stroke={deep} strokeWidth="1.3" fill="none" d={hang.map(h => `M${h.x} ${h.top}q${h.bend} ${h.length * 0.5} ${h.bend * 0.7} ${h.length}`).join('')} />
      {tones.map((tone, t) => <path key={tone} fill={tone} d={hang.filter(h => h.tone === t).map((h, j) => { const count = Math.ceil(h.length / 7.5); return Array.from({ length: count }, (_, i) => { const v = (i + 0.5) / count, x = h.x + 2 * v * (1 - v) * h.bend + v * v * h.bend * 0.7; return each(x, h.top + h.length * v, v, i + j, rnd); }).join(''); }).join('')} />)}
      <Foliage list={list} leaves={[deep, dark, mid, light, glow]} id={id} rnd={rnd} />
    </>
  );
}

export const Willow = (p: Art) => (
  <Weeping {...p} crown={{ leaves: ['#4f8a3e', '#6aa548', '#8bc15b', '#b1d977', '#dcf0a4'], bark: ['#7f654f', '#5f4939'], trunk: 126, y: 214, rx: 122, ry: 62, clumps: 20, thick: 14 }} strands={46} reach={168}
    each={(x, y, _, i) => leaf(x, y, 11, i % 2 ? 1.05 : 2.1, 0.22)} />
);

export const Wisteria = (p: Art) => (
  <Weeping {...p} crown={{ leaves: ['#6b4bb0', '#8763c9', '#a685e0', '#c5adf1', '#e8dcff'], bark: ['#7a5b4a', '#5b4237'], trunk: 88, y: 146, rx: 88, ry: 40, clumps: 16, thick: 9 }} strands={26} reach={82}
    each={(x, y, v, i, rnd) => circle(x + (i % 2 ? 1 : -1) * 3.4 * (1 - v), y, mix(4.4, 1.6, v)) + circle(x + (rnd() - 0.5) * 3, y + 2, mix(3.4, 1.3, v))} />
);

export function Pine({ g, seed, id }: Art) {
  const rnd = random(seed), k = mix(0.3, 1, Math.sqrt(g)), H = 292 * k, tiers = Math.round(mix(4, 9, g)), base = 30 * k;
  const tier = (i: number) => { const v = i / (tiers - 1); return { y: -base - (H - base - 34 * k) * v, w: mix(88, 17, Math.pow(v, 0.85)) * k, h: mix(60, 40, v) * k }; };
  const branch = ({ y, w, h }: ReturnType<typeof tier>, drop: number, wide: number, r: Random) => {
    const teeth = Math.max(5, Math.round(w / 9)), right: string[] = [];
    for (let i = 0; i <= teeth * 2; i++) {
      const u = 1 - i / teeth, x = u * w * wide, edge = y + drop + Math.abs(u) ** 1.7 * h * 0.34 * -0.6 + (i % 2 ? -h * 0.1 : h * 0.1 * (0.6 + r() * 0.8));
      right.push(`${x.toFixed(1)} ${edge.toFixed(1)}`);
    }
    return `M0 ${(y - h).toFixed(1)}C${(w * 0.18).toFixed(1)} ${(y - h * 0.55).toFixed(1)} ${(w * 0.55 * wide).toFixed(1)} ${(y - h * 0.3).toFixed(1)} ${right[0]}L${right.join('L')}C${(-w * 0.55 * wide).toFixed(1)} ${(y - h * 0.3).toFixed(1)} ${(-w * 0.18).toFixed(1)} ${(y - h * 0.55).toFixed(1)} 0 ${(y - h).toFixed(1)}z`;
  };
  const cones = Array.from({ length: Math.round(12 * from(g, 0.55, 1)) }, () => { const t = tier(rnd() * (tiers - 2)), u = (rnd() - 0.5) * 1.3; return { x: u * t.w, y: t.y - t.h * 0.16 + Math.abs(u) * -6 }; });
  return (
    <>
      <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={-80 * k} x2={80 * k} y1={-H * 0.6} y2={-H * 0.4}><stop stopColor="#5fb37c" /><stop offset=".45" stopColor="#2f8a5d" /><stop offset="1" stopColor="#1f6b4c" /></linearGradient></defs>
      <path fill="#7a5238" d={`M${-9 * k} 3L${-6 * k} ${-base - 30}H${6 * k}L${10 * k} 3z`} /><path fill="#5b3a28" d={`M${1 * k} 3L${1 * k} ${-base - 30}H${6 * k}L${10 * k} 3z`} />
      {Array.from({ length: tiers }, (_, i) => { const t = tier(i), r = random(seed + i * 91); return <g key={i}><path fill="#154d3a" d={branch(t, 5 * k, 1.02, r)} /><path fill={`url(#${id})`} d={branch(t, 0, 0.97, r)} /><path fill="#8fd49a" opacity=".5" d={leaf(-t.w * 0.12, t.y - t.h * 0.62, t.w * 0.62, 2.45, 0.1) + leaf(-t.w * 0.2, t.y - t.h * 0.32, t.w * 0.6, 2.75, 0.09)} /></g>; })}
      <path fill="#a8693c" d={cones.map(c => leaf(c.x, c.y, 12 * k, 1.57, 0.4)).join('')} /><path fill="#cf935c" d={cones.map(c => leaf(c.x - 1.4, c.y + 1, 8 * k, 1.57, 0.25)).join('')} />
    </>
  );
}

export function Palm({ g, seed }: Art) {
  const rnd = random(seed), k = mix(0.34, 1, Math.sqrt(g)), H = 232 * k, lean = 34 * k * (rnd() > 0.5 ? 1 : -1), fronds = Math.round(mix(5, 10, g));
  const trunkX = (v: number) => lean * v * v, w = 7.5 * mix(0.6, 1, g);
  const frond = (i: number) => {
    const u = fronds === 1 ? 0 : (i / (fronds - 1)) * 2 - 1, L = mix(100, 122, Math.abs(u)) * k * mix(0.9, 1.06, rnd());
    const a = -Math.PI / 2 + u * 1.9, tipX = Math.cos(a) * L * 1.02 + u * 12, tipY = Math.sin(a) * L * 0.72 + u * u * L * 0.5, cx = tipX * 0.55, cy = Math.min(tipY * 0.5, 0) - L * 0.34 * (0.4 + Math.abs(u));
    let d = '';
    for (let j = 1; j <= 15; j++) {
      const t = j / 15, x = 2 * t * (1 - t) * cx + t * t * tipX, y = 2 * t * (1 - t) * cy + t * t * tipY, dx = 2 * (1 - t) * cx + 2 * t * (tipX - cx), dy = 2 * (1 - t) * cy + 2 * t * (tipY - cy), dir = Math.atan2(dy, dx), len = L * 0.23 * Math.sin(Math.PI * mix(0.2, 0.9, t));
      d += leaf(x, y, len, dir + 0.8, 0.1) + leaf(x, y, len, dir - 0.8, 0.1);
    }
    return { d, rib: `M0 0Q${cx.toFixed(1)} ${cy.toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)}`, u };
  };
  const all = Array.from({ length: fronds }, (_, i) => frond(i)).sort((a, b) => Math.abs(a.u) - Math.abs(b.u));
  const nuts = Math.round(5 * from(g, 0.5, 1));
  return (
    <>
      <path fill="#a97f5b" d={`M${-w * 1.7} 3C${-w} ${-H * 0.2} ${lean * 0.3 - w} ${-H * 0.6} ${lean - w * 0.65} ${-H}h${w * 1.3}C${lean * 0.3 + w} ${-H * 0.6} ${w} ${-H * 0.2} ${w * 1.8} 3z`} />
      <path fill="#86603f" d={`M${w * 0.3} 3C${w * 0.3} ${-H * 0.2} ${lean * 0.3 + w * 0.2} ${-H * 0.6} ${lean + w * 0.1} ${-H}h${w * 0.55}C${lean * 0.3 + w} ${-H * 0.6} ${w} ${-H * 0.2} ${w * 1.8} 3z`} />
      <path stroke="#76522f" strokeWidth="1.6" fill="none" opacity=".7" d={Array.from({ length: Math.round(H / 14) }, (_, i) => { const v = (i + 1) / (H / 14 + 1); return `M${(trunkX(v) - w * 0.9).toFixed(1)} ${(-H * v).toFixed(1)}q${w} 4 ${w * 1.8} 0`; }).join('')} />
      <g transform={`translate(${lean} ${-H})`}>
        {all.map((f, i) => <g key={i}><path fill={i % 3 === 0 ? '#2a8157' : i % 3 === 1 ? '#3c9c61' : '#5bb871'} d={f.d} /><path d={f.rib} stroke="#c6dd83" strokeWidth="2" fill="none" strokeLinecap="round" /></g>)}
        <path fill="#6d4326" d={Array.from({ length: nuts }, (_, i) => circle((i - (nuts - 1) / 2) * 8, 7 + (i % 2) * 6, 7)).join('')} /><path fill="#a06b41" d={Array.from({ length: nuts }, (_, i) => circle((i - (nuts - 1) / 2) * 8 - 2, 5 + (i % 2) * 6, 2.6)).join('')} />
      </g>
    </>
  );
}

/* For the bushes, which use the same leaves. */
export { Foliage, spots, line, petal, type Clump, type Greens };
