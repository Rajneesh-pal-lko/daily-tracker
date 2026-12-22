import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Planting } from '@/lib/garden';
import { arrange, type Arrangement, type Place } from '@/lib/layout';
import type { Size } from '@/lib/species';
import { Sky } from './Sky';
import type { Light } from './light';
import { PLANT_TOP, World } from './world';

/** Half the width of the part you can point at. */
const REACH: Record<Size, number> = { flower: 84, bush: 100, tree: 92, giant: 128 };
const NOTHING: ReadonlySet<string> = new Set();
type Rows = (rows: Place['rows']) => ReactNode;

/**
 * The garden itself. What moves is drawn on a canvas. On top of it lies a button for each plant, so
 * it can be pointed at, reached with the keyboard and read out.
 */
export function Meadow({ plantings, all, how, light, names, hidden = NOTHING, done = 0, rainbow = false, moving = true, watered, onPick, onGuests, children }: {
  /** What is there today, or on the day shown. */ plantings: Planting[];
  /** Everything that has a place here. */ all: Planting[];
  how: Arrangement; light: Light; /** Names always shown, not only for the plant that is pointed at. */ names: boolean; hidden?: ReadonlySet<string>;
  /** Habits done that day. */ done?: number; rainbow?: boolean; moving?: boolean; watered?: { id: string; n: number } | null;
  onPick: (p: Planting) => void; onGuests?: (names: string[]) => void; children?: Rows;
}) {
  const park = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), ground = useRef<HTMLCanvasElement>(null), world = useRef<World | null>(null);
  const [width, setWidth] = useState(0);
  const [lit, setLit] = useState<string | null>(null);
  const tap = useRef({ touch: false, known: false });
  const strip = how === 'strip';

  useLayoutEffect(() => {
    const el = park.current!, measure = () => setWidth(el.clientWidth), seen = new ResizeObserver(measure);
    measure(); seen.observe(el);
    return () => seen.disconnect();
  }, []);

  /* Places depend only on what is planted, not on how far it has grown. */
  const planted = JSON.stringify(all.map(({ id, seed, size, near }) => ({ id, seed, size, near })));
  const place = useMemo(() => (width ? arrange(JSON.parse(planted) as Planting[], width, how) : null), [planted, width, how]);

  useEffect(() => { world.current = new World(canvas.current!, ground.current!); return () => { world.current?.stop(); world.current = null; }; }, []);
  useEffect(() => { if (world.current) world.current.onGuests = onGuests; }, [onGuests]);
  /* It only moves while someone can see it, and never for people who asked their device for less motion. */
  const ready = !!place;
  useEffect(() => {
    if (!ready) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const update = () => {
      const w = world.current;
      if (!w) return;
      const still = w.moves && !(w.moves = moving && !calm.matches);
      if (w.moves && inView && !document.hidden) w.start(); else w.stop();
      if (still) w.still();
    };
    update();
    const watch = new IntersectionObserver(([e]) => { inView = !!e?.isIntersecting; update(); });
    watch.observe(park.current!);
    document.addEventListener('visibilitychange', update); calm.addEventListener('change', update);
    return () => { watch.disconnect(); document.removeEventListener('visibilitychange', update); calm.removeEventListener('change', update); };
  }, [ready, moving]);
  useEffect(() => { if (place) world.current?.show({ place, plantings, hidden, light, butterflies: done, few: strip }); }, [place, plantings, hidden, light, done, strip]);

  /* Rain on the habit that was just done, and on every goal it helps. */
  const rained = useRef(watered?.n ?? 0);
  useEffect(() => {
    if (!watered || watered.n === rained.current) return;
    rained.current = watered.n;
    world.current?.water(plantings.filter(p => p.waters.includes(watered.id)).map(p => p.id));
  }, [watered, plantings]);

  const shown = place ? plantings.filter(p => !hidden.has(p.id) && place.spots.has(p.id)) : [], near = shown.find(p => p.id === lit)?.near;

  /* Moves names apart that would lie on top of each other. */
  const text = shown.map(p => p.name + p.text).join();
  useLayoutEffect(() => {
    const tags = [...park.current!.querySelectorAll<HTMLElement>('.spot .tag')];
    for (const t of tags) t.style.translate = '';
    if (!names) return;
    const edge = park.current!.getBoundingClientRect(), placed: { left: number; right: number; top: number; bottom: number }[] = [];
    const boxes = tags.map(tag => { const { left, right, top, bottom } = tag.getBoundingClientRect(); return { tag, left, right, top, bottom }; }).sort((a, b) => a.top - b.top);
    for (const { tag, ...b } of boxes) {
      const aside = Math.max(edge.left + 4 - b.left, 0) - Math.max(b.right - edge.right + 4, 0);
      let down = 0;
      b.left += aside; b.right += aside;
      for (let i = 0; i < 6; i++) { const hit = placed.find(q => q.left < b.right + 4 && q.right > b.left - 4 && q.top < b.bottom + down + 3 && q.bottom > b.top + down - 3); if (!hit) break; down = hit.bottom + 4 - b.top; }
      if (aside || down) tag.style.translate = `${aside}px ${down}px`;
      placed.push({ ...b, top: b.top + down, bottom: b.bottom + down });
    }
  }, [names, place, text]);

  return (
    <div className={strip ? 'park strip-park' : 'park'} data-light={light} data-how={how}>
      <div className="meadow" ref={park} style={{ height: place?.h ?? (strip ? 352 : 900) }}
        onPointerMove={e => { if (e.pointerType === 'touch') return; const box = canvas.current!.getBoundingClientRect(); world.current?.point({ x: e.clientX - box.left, y: e.clientY - box.top }); }}
        onPointerLeave={() => world.current?.point(null)}
        onPointerDown={e => {
          tap.current = { touch: e.pointerType === 'touch', known: (e.target as Element).closest('.spot')?.getAttribute('data-id') === lit };
          if (!(e.target as Element).closest('.spot')) setLit(null);
          if (e.pointerType !== 'touch') return;
          const box = canvas.current!.getBoundingClientRect(); world.current?.point({ x: e.clientX - box.left, y: e.clientY - box.top }); setTimeout(() => world.current?.point(null), 500);
        }}>
        <Sky rainbow={rainbow} height={place ? place.horizon + 40 : 0} />
        <div className="land" style={{ width: place?.w }}>
          <canvas ref={ground} aria-hidden="true" /><canvas ref={canvas} aria-hidden="true" />
          {place && children?.(place.rows)}
          {shown.map(p => {
            const { x, y, s } = place!.spots.get(p.id)!, half = REACH[p.size] * s, high = (p.size === 'flower' ? 96 : PLANT_TOP[p.size] * Math.max(0.5, Math.sqrt(p.grown.at(-1) ?? 1))) * s, low = (p.size === 'flower' ? 34 : 24) * s;
            const show = names || lit === p.id || near?.includes(p.id);
            return (
              <button type="button" key={p.id} data-id={p.id} className={`spot${show ? ' shown' : ''}`} style={{ left: x - half, top: y - high, width: half * 2, height: high + low, zIndex: Math.round(y) }}
                aria-label={`${p.name}: ${p.text}${p.thirsty ? ', thirsty' : ''}`}
                onPointerEnter={e => { if (e.pointerType !== 'touch') setLit(p.id); }} onPointerLeave={e => { if (e.pointerType !== 'touch') setLit(null); }} onFocus={() => setLit(p.id)} onBlur={() => setLit(null)}
                onClick={() => {
                  /* There is no pointing with a finger, so the first tap shows the name and the next one opens it. */
                  if (tap.current.touch && !names && !tap.current.known && !strip) { setLit(p.id); return; }
                  onPick(p);
                }}>
                <span className="tag"><b>{p.name}</b>{!strip && <span>{p.text}</span>}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
