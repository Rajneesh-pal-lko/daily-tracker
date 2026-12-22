import { useMemo, type ReactNode } from 'react';
import type { Planting } from '@/lib/garden';
import type { Size } from '@/lib/species';
import { circle, leaf, petal, puff, random } from './plants/draw';
import { PlantArt } from './plants/PlantArt';

export type Light = 'morning' | 'day' | 'sunset' | 'night';
export const lightAt = (hour: number): Light => (hour >= 5 && hour < 9 ? 'morning' : hour >= 9 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'sunset' : 'night');
export const LIGHTS: Light[] = ['morning', 'day', 'sunset', 'night'];

/** The far end of the garden: sky, sun or moon, clouds and mountains. */
export function Sky({ rainbow = false }: { rainbow?: boolean }) {
  return (
    <div className="sky" aria-hidden="true">
      <i className="orb" />
      <svg className="stars" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMin slice"><path fill="#fff" d={STARS} /></svg>
      {rainbow && <svg className="rainbow" viewBox="0 0 800 400"><g fill="none" strokeWidth="13">{['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'].map((c, i) => <path key={c} stroke={c} d={`M${20 + i * 12} 400a${380 - i * 12} ${380 - i * 12} 0 0 1 ${760 - i * 24} 0`} />)}</g></svg>}
      <svg className="cloud" viewBox="0 -14 220 92"><path d={CLOUD} /></svg><svg className="cloud two" viewBox="0 -14 220 92"><path d={CLOUD} /></svg><svg className="cloud three" viewBox="0 -14 220 92"><path d={CLOUD} /></svg>
      <svg className="peaks" viewBox="0 0 1600 360" preserveAspectRatio="xMidYMax slice">
        <path className="p1" d="M0 230L120 150 210 196 380 62 470 128 560 90 700 206 830 118 930 180 1090 40 1190 126 1290 84 1420 190 1510 140 1600 200V360H0z" />
        <path className="snow" d="M380 62L326 105 352 101 372 116 394 98 420 112 432 100zM1090 40L1026 90 1056 86 1078 104 1104 84 1132 98 1146 88zM560 90L526 107 548 108 566 118 584 108 592 112zM1290 84L1254 99 1276 102 1294 112 1312 103 1326 106zM120 150L97 165 114 166 128 172 146 163z" />
        <path className="p2" d="M0 270C120 210 220 226 340 250S560 178 700 226 900 262 1040 214s240-10 340 20 160-14 220-24v150H0z" />
        <path className="p3" d={WOODS} />
      </svg>
    </div>
  );
}
const CLOUD = 'M30 72a26 26 0 0 1 4-51 40 40 0 0 1 74-7 30 30 0 0 1 47 14 23 23 0 0 1 26 44z';
const STARS = (() => { const r = random(11); return Array.from({ length: 90 }, () => circle(r() * 1200, r() * 260, 0.5 + r() * 1.2)).join(''); })();
/** A line of far trees on a low hill. */
const WOODS = (() => {
  const r = random(5); let d = 'M0 306C200 280 420 288 640 300S1100 312 1600 284V360H0z';
  for (let x = 8; x < 1600; x += 15 + r() * 16) { const y = 296 + Math.sin(x / 260) * 8, s = 13 + r() * 15; d += r() > 0.55 ? `M${x} ${y - s * 2.5}l${s * 0.62} ${s * 2.7}h${-s * 1.24}z` : circle(x, y - s * 0.8, s); }
  return d;
})();

/** A stretch of lawn, with its far edge on top. Tufts and small flowers keep the same size on any screen. */
export function Lawn({ i, decor = true }: { i: number; decor?: boolean }) {
  return (
    <div className={`lawn l${i}`} aria-hidden="true">
      <svg className="edge" viewBox="0 0 1200 60" preserveAspectRatio="none"><path d={EDGES[i % EDGES.length]} /></svg>
      <svg className="turf" width="100%" height="100%"><defs><pattern id={`turf${i}`} width="360" height="170" patternUnits="userSpaceOnUse" x={i * 130}>
        <path fill="#fff" opacity=".13" d={TUFTS[0]} /><path fill="#0d4a26" opacity=".2" d={TUFTS[1]} /><path fill="#fff" opacity=".8" d={TUFTS[2]} /><path fill="#ffd84d" d={TUFTS[3]} />
      </pattern></defs><rect width="100%" height="100%" fill={`url(#turf${i})`} /></svg>
      {decor && <Decor i={i} />}
    </div>
  );
}
const EDGES = ['M0 34C180 4 380 2 620 22S1010 44 1200 14V60H0z', 'M0 16C220 46 420 44 640 24S1020 0 1200 26V60H0z', 'M0 30C240 6 480 10 700 28S1040 42 1200 20V60H0z', 'M0 14C200 34 460 40 700 22S1060 6 1200 28V60H0z'];
const TUFTS = (() => {
  const r = random(23), tuft = () => { const x = 15 + r() * 330, y = 20 + r() * 140; return leaf(x, y, 9, -2.1, 0.12) + leaf(x, y, 12, -1.57, 0.11) + leaf(x, y, 8, -1, 0.12); };
  const flowers = Array.from({ length: 5 }, () => [20 + r() * 320, 20 + r() * 130] as const);
  return [Array.from({ length: 9 }, tuft).join(''), Array.from({ length: 9 }, tuft).join(''), flowers.map(([x, y]) => [0, 1, 2, 3, 4].map(i => petal(x, y, 4.4, i * 1.257, 0.5)).join('')).join(''), flowers.map(([x, y]) => circle(x, y, 1.4)).join('')];
})();

/** Things that stand about in the garden: a cottage, a bench under a lamp, a pond and a fence. */
export function Decor({ i }: { i: number }) {
  if (i === 0) return (
    <div className="decor cottage"><i className="glow" style={{ left: '26%', top: '68%' }} /><i className="glow" style={{ left: '70%', top: '68%' }} /><svg viewBox="0 -14 170 144" width="100%"><ellipse cx="86" cy="118" rx="80" ry="9" fill="#123c25" opacity=".16" />
      <path fill="#b9c4d0" opacity=".5" d={circle(122, 12, 6) + circle(130, 2, 8)} /><path fill="#a9553f" d="M112 22h15v34h-15z" /><path fill="#f7ead2" d="M30 62h108v54H30z" /><path fill="#e2cfae" d="M104 62h34v54h-34z" />
      <path fill="#d9694a" d="M14 66L44 24h84l28 42z" /><path fill="#b9523a" d="M100 66l24-42h4l28 42z" /><path fill="#7a4b34" d="M60 82a10 10 0 0 1 20 0v34H60z" /><path className="window" d="M36 78h16v18H36zM112 78h16v18h-16zM88 78h12v18H88z" />
      <path stroke="#fff" strokeWidth="2" d="M44 78v18M36 87h16M120 78v18M112 87h16" /><path fill="#4f9d58" d={puff(28, 114, 13, random(3)) + puff(142, 115, 12, random(4)) + puff(100, 117, 8, random(6))} /><path fill="#ff8fae" d={[[24, 108], [33, 113], [140, 109], [148, 115], [98, 113]].map(([x = 0, y = 0]) => circle(x, y, 2.4)).join('')} /></svg></div>
  );
  if (i === 1) return (
    <div className="decor bench"><i className="glow" style={{ left: '80%', top: '20%' }} /><svg viewBox="0 0 160 150" width="100%"><ellipse cx="72" cy="140" rx="66" ry="7" fill="#123c25" opacity=".18" />
      <path stroke="#3b4350" strokeWidth="5" strokeLinecap="round" d="M128 140V42" /><path fill="#3b4350" d="M118 42h20l-3-22h-14zM116 18h24l-6-8h-12z" /><path className="window" d="M121 39h14l-2-17h-10z" />
      <path stroke="#3b4350" strokeWidth="5" strokeLinecap="round" d="M22 138v-34M96 138v-34M16 106h12M90 106h12" /><path fill="#b9774a" d="M10 74h98v9H10zM10 88h98v9H10z" /><path fill="#8f5a36" d="M8 106h102v8H8z" /></svg></div>
  );
  if (i === 2) return (
    <svg className="decor pond" viewBox="0 0 330 96" width="300"><path fill="#c9b98f" d="M12 52C10 20 90 6 170 8S322 24 318 54 240 92 160 90 14 84 12 52z" /><path className="water" d="M24 52C22 26 96 14 170 16S308 30 306 54 236 84 160 82 26 78 24 52z" />
      <path stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity=".55" d="M60 40q18-5 34 0M210 66q22-6 42 0M120 66q12-4 24 0M236 34q14-4 26 0" />
      <path fill="#3f9a5e" d="M92 58a18 7 0 1 1 1 .2L108 56zM196 46a20 8 0 1 1 1 .2L214 43zM166 70a14 5 0 1 1 1 .2L178 68z" />
      {[[108, 50], [214, 36]].map(([x = 0, y = 0]) => <g key={x}><path fill="#e86f9f" d={[-2.5, -2, -1.1, -0.6].map(a => petal(x, y, 15, a, 0.4)).join('')} /><path fill="#ffb3cd" d={[-2.1, -1.57, -1].map(a => petal(x, y + 1, 13, a, 0.42)).join('')} /></g>)}
      <path fill="#8a8f98" d={circle(30, 74, 8) + circle(44, 81, 6) + circle(300, 34, 7)} /><path fill="#b1b6bf" d={circle(28, 71, 5) + circle(43, 79, 3.6) + circle(298, 32, 4)} />
      <path fill="#4b9a50" d={[0, 1, 2, 3, 4].map(k => leaf(286 + k * 6, 76, 34 + (k % 2) * 10, -1.75 + k * 0.1, 0.07)).join('')} /></svg>
  );
  return <svg className="decor fence" width="100%" height="46" aria-hidden="true"><defs><pattern id="fence" width="30" height="46" patternUnits="userSpaceOnUse"><path fill="#e9e2d2" d="M0 17h30v5H0zM0 32h30v5H0z" /><path fill="#fffaf0" d="M8 10l7-8 7 8v35H8z" /><path fill="#ded5c2" d="M17 5l5 5v35h-5z" /></pattern></defs><rect width="100%" height="46" fill="url(#fence)" /></svg>;
}

export const MOST_BUTTERFLIES = 8;
/** Butterflies: one for each habit done that day. */
export function Butterflies({ count }: { count: number }) {
  return <div className="flying" aria-hidden="true">{Array.from({ length: Math.min(count, MOST_BUTTERFLIES) }, (_, i) => (
    <span key={i} className={`fly f${i}`}><svg viewBox="-12 -10 24 20" width="26" height="22" style={{ color: ['#ff8a3d', '#7c6cf0', '#ff6fa5', '#2ab7ca', '#ffd02e', '#5a8dee', '#ef5350', '#ffffff'][i] }}>
      <g className="wing"><path fill="currentColor" d="M0-1C-3-9-11-9-11-3-11 1-5 2 0 1zM0 1C-5 1-9 4-7 7-5 10-1 6 0 2z" /><path fill="#fff" opacity=".6" d={circle(-7, -4, 1.4)} /></g>
      <g className="wing right"><path fill="currentColor" d="M0-1C3-9 11-9 11-3 11 1 5 2 0 1zM0 1C5 1 9 4 7 7 5 10 1 6 0 2z" /><path fill="#fff" opacity=".6" d={circle(7, -4, 1.4)} /></g>
      <path d="M0-4V6" stroke="#33242c" strokeWidth="1.8" strokeLinecap="round" /></svg></span>
  ))}</div>;
}
export const Fireflies = () => <div className="fireflies" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 9) % 97}%`, top: `${22 + ((i * 53) % 70)}%`, animationDelay: `${-i * 0.7}s` }} />)}</div>;

/** One planting with its name on a small sign. */
export function Plot({ p, onPick, drops = 0, short = false }: { p: Planting; onPick: (p: Planting) => void; /** Changes each time it is watered. */ drops?: number; short?: boolean }) {
  /* A little out of line, always the same way, so the rows do not look like a table. */
  const shift = useMemo(() => { const r = random(p.seed); return { '--dx': `${Math.round((r() - 0.5) * 22)}px`, '--dy': `${Math.round(r() * -12)}px`, '--lag': `${(-r() * 6).toFixed(1)}s` } as React.CSSProperties; }, [p.seed]);
  return (
    <button type="button" className={`plot ${p.size}`} style={shift} onClick={() => onPick(p)} aria-label={`${p.name}: ${p.text}${p.thirsty ? ', thirsty' : ''}`}>
      {drops > 0 && <span className="drops" key={drops} aria-hidden="true"><i /><i /><i /><i /><i /></span>}
      <PlantArt plant={p.plant} grown={p.grown} seed={p.seed} thirsty={p.thirsty} />
      <span className="tag"><b>{p.name}</b>{!short && <span>{p.text}</span>}</span>
    </button>
  );
}

export const ORDER: Size[] = ['giant', 'tree', 'bush', 'flower'];

/** One row in the garden, for plants of one size. */
export function Bed({ i, name, children }: { i: number; name: ReactNode; children: ReactNode }) {
  return <section className={`bed ${ORDER[i]}`}><Lawn i={i} /><h2>{name}</h2><div className="plots">{children}</div></section>;
}
