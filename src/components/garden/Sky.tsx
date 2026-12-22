import { circle, random } from '../plants/draw';

/** Sun or moon, stars, clouds and sometimes a rainbow. The mountains are part of the ground, in front of it. */
export function Sky({ rainbow = false, height }: { rainbow?: boolean; height: number }) {
  return (
    <div className="sky" aria-hidden="true" style={{ height }}>
      <svg className="stars" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMin slice"><path fill="#fff" d={STARS} /></svg>
      <i className="orb" />
      {rainbow && <svg className="rainbow" viewBox="0 0 800 400"><g fill="none" strokeWidth="13">{['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'].map((c, i) => <path key={c} stroke={c} d={`M${20 + i * 12} 400a${380 - i * 12} ${380 - i * 12} 0 0 1 ${760 - i * 24} 0`} />)}</g></svg>}
      {['', ' two', ' three', ' four'].map(c => <svg key={c} className={`cloud${c}`} viewBox="0 -14 220 92"><path d={CLOUD} /></svg>)}
    </div>
  );
}
const CLOUD = 'M30 72a26 26 0 0 1 4-51 40 40 0 0 1 74-7 30 30 0 0 1 47 14 23 23 0 0 1 26 44z';
const STARS = (() => { const r = random(11); return Array.from({ length: 90 }, () => circle(r() * 1200, r() * 260, 0.5 + r() * 1.2)).join(''); })();
