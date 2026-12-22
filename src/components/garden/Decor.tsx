import { circle, leaf, petal, puff, random } from '../plants/draw';

/* Things that stand about in the garden. Each is drawn with its foot at 0, 0. */

export const Cottage = () => (
  <g transform="translate(-86 -118)">
    <ellipse cx="86" cy="118" rx="84" ry="10" fill="#123c25" opacity=".2" />
    <path fill="#a9553f" d="M112 14h15v42h-15z" /><path fill="#c56b52" d="M110 11h19v6h-19z" />
    <path fill="#f7ead2" d="M30 62h108v54H30z" /><path fill="#e2cfae" d="M104 62h34v54h-34z" />
    <path fill="#d9694a" d="M14 66L44 24h84l28 42z" /><path fill="#b9523a" d="M100 66l24-42h4l28 42z" />
    <path stroke="#c25a3d" strokeWidth="1.4" fill="none" d="M37 34h84M30 44h80M23 54h80" />
    <path fill="#7a4b34" d="M60 82a10 10 0 0 1 20 0v34H60z" /><path fill="#e8c15a" d={circle(76, 98, 1.6)} />
    <path className="window" d="M36 78h16v18H36zM112 78h16v18h-16zM88 78h12v18H88z" />
    <path stroke="#fff" strokeWidth="2" d="M44 78v18M36 87h16M120 78v18M112 87h16M94 78v18" />
    <path fill="#8a5a3c" d="M34 96h20v5H34zM110 96h20v5h-20z" /><path fill="#ff7fa2" d={[37, 42, 47, 52, 113, 118, 123, 128].map((x, i) => circle(x, 94 - (i % 2), 2.6)).join('')} />
    <path fill="#4f9d58" d={puff(26, 114, 14, random(3)) + puff(146, 115, 13, random(4)) + puff(101, 117, 8, random(6))} /><path fill="#7cc46f" d={puff(23, 110, 8, random(3)) + puff(143, 111, 7, random(4))} />
    <path fill="#ff8fae" d={[[20, 107], [30, 112], [27, 104], [142, 108], [151, 114], [98, 113]].map(([x = 0, y = 0]) => circle(x, y, 2.4)).join('')} />
  </g>
);

export const Bench = () => (
  <g transform="translate(-60 -140)">
    <ellipse cx="66" cy="140" rx="72" ry="8" fill="#123c25" opacity=".2" />
    <path stroke="#3b4350" strokeWidth="5" strokeLinecap="round" d="M128 140V42" /><path fill="#3b4350" d="M118 42h20l-3-22h-14zM116 18h24l-6-8h-12z" /><path className="window" d="M121 39h14l-2-17h-10z" />
    <path stroke="#3b4350" strokeWidth="5" strokeLinecap="round" d="M22 138v-34M96 138v-34M16 106h12M90 106h12" /><path fill="#b9774a" d="M10 74h98v9H10zM10 88h98v9H10z" /><path fill="#d08c5b" d="M10 74h98v3H10zM10 88h98v3H10z" /><path fill="#8f5a36" d="M8 106h102v8H8z" />
  </g>
);

/** Water lilies and reeds, 330 wide, with the middle of the pond at 0, 0. */
export const PondLife = () => (
  <g transform="translate(-165 -48)">
    <path fill="#3f9a5e" d="M92 58a18 7 0 1 1 1 .2L108 56zM196 46a20 8 0 1 1 1 .2L214 43zM166 70a14 5 0 1 1 1 .2L178 68z" />
    {[[108, 50], [214, 36]].map(([x = 0, y = 0]) => <g key={x}><path fill="#e86f9f" d={[-2.5, -2, -1.1, -0.6].map(a => petal(x, y, 15, a, 0.4)).join('')} /><path fill="#ffb3cd" d={[-2.1, -1.57, -1].map(a => petal(x, y + 1, 13, a, 0.42)).join('')} /></g>)}
    <path fill="#8a8f98" d={circle(30, 74, 8) + circle(44, 81, 6) + circle(300, 34, 7) + circle(250, 90, 7) + circle(262, 88, 5)} /><path fill="#b1b6bf" d={circle(28, 71, 5) + circle(43, 79, 3.6) + circle(298, 32, 4) + circle(248, 88, 4)} />
  </g>
);
export const Reeds = () => (
  <><path fill="#3f8a4a" d={[0, 1, 2, 3, 4, 5].map(k => leaf(k * 5 - 12, 2, 36 + (k % 3) * 9, -1.75 + k * 0.08, 0.06)).join('')} /><path fill="#6fb35f" d={[0, 1, 2].map(k => leaf(k * 8 - 9, 2, 30 + (k % 2) * 8, -1.68 + k * 0.1, 0.06)).join('')} />
    <path stroke="#5f8a45" strokeWidth="1.6" fill="none" d="M-6 0Q-7-26-9-44M6 0Q7-24 9-40" /><path stroke="#7a4a2c" strokeWidth="5" strokeLinecap="round" d="M-9.500-44L-10-54M9.500-40L10.500-50" /></>
);
export const Rock = ({ seed }: { seed: number }) => { const r = random(seed), w = 12 + r() * 9, h = w * (0.55 + r() * 0.25); return (
  <><ellipse cx="3" cy="1" rx={w * 1.15} ry={w * 0.3} fill="#123c25" opacity=".2" /><path fill="#8d929b" d={`M${-w} 2C${-w * 1.1} ${-h * 0.7} ${-w * 0.5} ${-h * 1.1} ${w * 0.1} ${-h}S${w * 1.1} ${-h * 0.5} ${w} 2z`} /><path fill="#b4b9c1" d={`M${-w * 0.8} ${-h * 0.2}C${-w * 0.8} ${-h * 0.8} ${-w * 0.4} ${-h} ${w * 0.1} ${-h * 0.94}S${w * 0.3} ${-h * 0.5} ${-w * 0.2} ${-h * 0.42} ${-w * 0.7} 0 ${-w * 0.8} ${-h * 0.2}z`} /></>
); };
export const Fence = () => <><path fill="#e9e2d2" d="M0-33h30v5H0zM0-18h30v5H0z" /><path fill="#fffaf0" d="M8-40l7-8 7 8V-3H8z" /><path fill="#ded5c2" d="M17-45l5 5V-3h-5z" /></>;

/** A clump of grass. */
export const Tuft = ({ seed }: { seed: number }) => {
  const r = random(seed), blades = Array.from({ length: 7 }, (_, i) => ({ x: (i - 3) * 1.7, L: 9 + r() * 9, a: -1.57 + (i - 3) * 0.17 + (r() - 0.5) * 0.2 }));
  return <><path fill="#3f8f3f" d={blades.filter((_, i) => i % 2 === 0).map(b => leaf(b.x, 1, b.L, b.a, 0.1)).join('')} /><path fill={seed % 2 ? '#79bd55' : '#93cf62'} d={blades.filter((_, i) => i % 2 === 1).map(b => leaf(b.x, 1, b.L * 0.92, b.a, 0.11)).join('')} /></>;
};

/** Dug earth, 172 wide, with its far edge near 0. */
export const Soil = ({ seed }: { seed: number }) => {
  const r = random(seed * 31 + 7), ring = (k: number) => { const p = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283, q = k * (0.94 + r() * 0.1); return [Math.cos(a) * 86 * q, 29 + Math.sin(a) * 31 * q] as const; }); return p.map(([x, y], i) => { const [bx, by] = p[(i + 1) % 12]!, m = `${((x + bx) / 2).toFixed(1)} ${((y + by) / 2).toFixed(1)}`; return i ? `Q${x.toFixed(1)} ${y.toFixed(1)} ${m}` : `M${m}`; }).join('') + `Q${p[0]![0].toFixed(1)} ${p[0]![1].toFixed(1)} ${((p[0]![0] + p[1]![0]) / 2).toFixed(1)} ${((p[0]![1] + p[1]![1]) / 2).toFixed(1)}z`; };
  const crumbs = (n: number) => Array.from({ length: n }, () => { const a = r() * 6.283, v = Math.sqrt(r()) * 0.84; return circle(Math.cos(a) * 86 * v, 29 + Math.sin(a) * 30 * v, 0.9 + r() * 1.5); }).join('');
  const edge = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * 6.283 + r() * 0.12; return { x: Math.cos(a) * 86, y: 30 + Math.sin(a) * 31 }; });
  return <><path fill="#4f8f3f" opacity=".55" d={ring(1.06)} /><path fill="#6b472f" d={ring(0.98)} /><path fill="#825a3d" d={ring(0.88)} /><path fill="#a3785a" d={crumbs(26)} /><path fill="#543521" d={crumbs(22)} />
    <path fill="#5fae4c" d={edge.map((e, i) => leaf(e.x, e.y + 2, 8 + (i % 3) * 2, -1.9 + (i % 4) * 0.2, 0.13)).join('')} /><path fill="#97d068" d={edge.map((e, i) => leaf(e.x + 3, e.y + 2, 7 + (i % 2) * 3, -1.3 - (i % 3) * 0.15, 0.13)).join('')} /></>;
};
