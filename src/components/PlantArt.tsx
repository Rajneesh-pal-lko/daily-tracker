import type { CSSProperties, ReactNode } from 'react';
import type { Plant } from '@/lib/plan';

/*
 * One plant, drawn for how far it has grown (0 to 1). It starts as a seed in the soil, sprouts with
 * the first watering, and gets taller and fuller until it carries fruit, blossom or a full flower.
 */
export function PlantArt({ plant, grown, thirsty = false, size = 120 }: { plant: Plant; grown: number; thirsty?: boolean; size?: number }) {
  const Shape = SHAPES[plant];
  return (
    <svg className={thirsty ? 'plant thirsty' : 'plant'} width={size} height={size * 1.2} viewBox="0 0 200 240" aria-hidden="true">
      <ellipse cx="100" cy="226" rx="46" ry="11" fill="#6b4430" /><ellipse cx="100" cy="222" rx="38" ry="7" fill="#8a5a3f" />
      <g className="sway">{grown <= 0 ? <Seed /> : grown < 0.1 ? <Sprout s={0.6 + grown * 6} /> : <Shape g={(grown - 0.1) / 0.9} />}</g>
    </svg>
  );
}

const at = (x: number, y: number, s: number, turn = 0): CSSProperties['transform'] => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${s})`;
/** 0 until a, 1 from b, and in between on the way. */
const from = (g: number, a: number, b: number) => Math.min(1, Math.max(0, (g - a) / (b - a)));

const Seed = () => <><path d="M92 219c-2-12 8-17 15-13 5 5 3 14-3 16z" fill="#d9a25f" /><path d="M97 217c0-7 5-10 9-9" fill="none" stroke="#f3cf97" strokeWidth="2.5" strokeLinecap="round" /></>;

const LEAF = 'M0 0C6-20 30-26 48-20 42-2 20 8 0 0z';
const Leaf = ({ x, y, s, turn = 0, flip = false, fill = '#46b36b' }: { x: number; y: number; s: number; turn?: number; flip?: boolean; fill?: string }) =>
  <path d={LEAF} fill={fill} style={{ transform: `${at(x, y, s, turn)} scaleX(${flip ? -1 : 1})` }} />;

const Sprout = ({ s }: { s: number }) => <g style={{ transform: at(100, 222, s) }}><path d="M0 0C-2-16 2-26 0-40" stroke="#3f9f5d" strokeWidth="6" fill="none" strokeLinecap="round" /><Leaf x={0} y={-36} s={0.8} /><Leaf x={0} y={-30} s={0.8} flip fill="#5cc97f" /></g>;

/* Where the leaves sit in a round crown, from the ones that come first to the last. */
const CROWN: [number, number, number][] = [[0, -122, 34], [-28, -106, 28], [28, -108, 29], [-14, -148, 30], [20, -146, 28], [-50, -120, 25], [51, -122, 25], [2, -170, 24]];
const FRUIT: [number, number][] = [[-34, -100], [30, -98], [2, -118], [-20, -136], [44, -124], [18, -152], [-50, -118], [-4, -160]];

function Tree({ g, dark, mid, light, bark, children }: { g: number; dark: string; mid: string; light: string; bark: string; children: (r: (i: number) => number) => ReactNode }) {
  const size = 0.42 + 0.58 * Math.sqrt(g);
  /* Each part of the crown swells up in its turn. */
  const full = (i: number) => from(g, i * 0.075 - 0.35, i * 0.075 + 0.12);
  return (
    <g style={{ transform: at(100, 224, size * 1.06) }}>
      <path d="M-11 0C-6-24-9-50-5-88L4-88C7-52 5-24 12 0z" fill={bark} /><path d="M3 0C2-26 1-50 1-88L4-88C7-52 5-24 12 0z" fill="#000" opacity=".16" />
      <path d="M-3-66C-14-78-24-86-32-98M3-60C14-74 24-84 32-98" stroke={bark} strokeWidth="6" fill="none" strokeLinecap="round" />
      {CROWN.map(([x, y, r], i) => <circle key={i} cx={x} cy={y + 5} r={r * full(i)} fill={dark} />)}
      {CROWN.map(([x, y, r], i) => <circle key={i} cx={x - 2} cy={y - 1} r={r * 0.9 * full(i)} fill={mid} />)}
      {CROWN.map(([x, y, r], i) => <circle key={i} cx={x - r * 0.26} cy={y - r * 0.36} r={r * 0.42 * full(i)} fill={light} />)}
      {children(i => from(g, 0.55 + i * 0.05, 0.66 + i * 0.05))}
    </g>
  );
}

const Mango = ({ g }: { g: number }) => (
  <Tree g={g} dark="#2b7f4b" mid="#3fa862" light="#6acb83" bark="#7a4f35">{r => FRUIT.map(([x, y], i) => (
    <g key={i} style={{ transform: at(x, y, r(i)) }}><path d="M0-9C10-9 12 5 4 11-4 16-11 6-8-3-7-7-4-9 0-9z" fill="#ffb02e" /><path d="M0-9C8-9 11 2 6 8 7 0 5-6 0-9z" fill="#f4743b" /></g>
  ))}</Tree>
);

const Blossom = ({ g }: { g: number }) => (
  <Tree g={g} dark="#d9668f" mid="#f48fb1" light="#ffc1d6" bark="#5f4038">{r => FRUIT.map(([x, y], i) => (
    <g key={i} style={{ transform: at(x, y, r(i)) }}>{[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-6" rx="4.5" ry="6.5" fill="#fff" style={{ transform: `rotate(${a}deg)` }} />)}<circle r="3" fill="#ffd02e" /></g>
  ))}</Tree>
);

function Sunflower({ g }: { g: number }) {
  const h = 60 + 112 * Math.sqrt(g), open = from(g, 0.35, 0.9), head = 0.35 + 0.65 * from(g, 0.1, 1);
  return (
    <g style={{ transform: at(100, 224, 1) }}>
      <path d={`M0 0C-6 ${-h * 0.35} 6 ${-h * 0.65} 0 ${-h}`} stroke="#3f9f5d" strokeWidth={6 + 3 * g} fill="none" strokeLinecap="round" />
      {[0.22, 0.4, 0.58, 0.74].map((p, i) => <Leaf key={p} x={0} y={-h * p} s={(1.05 - i * 0.12) * from(g, i * 0.15 - 0.15, i * 0.15 + 0.15)} flip={i % 2 === 1} turn={i % 2 ? -8 : 8} fill={i % 2 ? '#5cc97f' : '#46b36b'} />)}
      <g className="flower" style={{ transform: at(0, -h, head) }}>
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0C-10-20-7-38 0-46 7-38 10-20 0 0z" fill={i % 2 ? '#ffb81c' : '#ffd84d'} style={{ transform: `rotate(${i * 22.5}deg) scale(${0.35 + 0.65 * open})` }} />)}
        <circle r="19" fill="#6b3f22" /><circle r="12" fill="#8f5a31" /><circle r="5" fill="#6b3f22" />
      </g>
    </g>
  );
}

function Pine({ g }: { g: number }) {
  const size = 0.4 + 0.6 * Math.sqrt(g);
  return (
    <g style={{ transform: at(100, 224, size) }}>
      <path d="M-9 0L-6-60H6L9 0z" fill="#7a4f35" /><path d="M2 0L1-60H6L9 0z" fill="#000" opacity=".16" />
      {[[-30, 60], [-68, 51], [-104, 41], [-137, 30]].map(([y = 0, w = 0], i) => {
        const s = from(g, i * 0.16 - 0.2, i * 0.16 + 0.15);
        return <g key={i} style={{ transform: at(0, y, s) }}><path d={`M0-58C${w * 0.3}-32 ${w * 0.7}-10 ${w} 0 ${w * 0.5} 11-${w * 0.5} 11-${w} 0-${w * 0.7}-10-${w * 0.3}-32 0-58z`} fill={i % 2 ? '#2f9560' : '#27825a'} /><path d={`M0-58C${w * 0.3}-32 ${w * 0.7}-10 ${w} 0 ${w * 0.6} 6 ${w * 0.3} 8 8 8 14-14 8-38 0-58z`} fill="#0b3d2a" opacity=".22" /></g>;
      })}
      {[[-26, -46], [18, -58], [-10, -84], [22, -92], [-16, -116], [8, -134]].map(([x = 0, y = 0], i) => <circle key={i} cx={x} cy={y} r={5 * from(g, 0.6 + i * 0.05, 0.7 + i * 0.05)} fill={i % 2 ? '#ff7a59' : '#ffd02e'} />)}
      <path d="M0-14L4-4 14-4 6 3 9 13 0 7-9 13-6 3-14-4-4-4z" fill="#ffd02e" style={{ transform: at(0, -196, from(g, 0.94, 1)) }} />
    </g>
  );
}

const SHAPES: Record<Plant, (p: { g: number }) => ReactNode> = { mango: Mango, blossom: Blossom, sunflower: Sunflower, pine: Pine };
export const PLANT_NAMES: Record<Plant, string> = { mango: 'Mango tree', blossom: 'Cherry blossom', sunflower: 'Sunflower', pine: 'Pine' };
