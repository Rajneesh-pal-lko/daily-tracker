import { useEffect, useMemo, useRef, useState } from 'react';
import { plural } from '@/lib/constants';
import { addDays, format, parse } from '@/lib/dates';
import { firstPlanted, plantings, type Planting } from '@/lib/garden';
import type { Goal, Period, View } from '@/lib/plan';
import { countsAsDone, mark } from '@/lib/stats';
import type { Habit } from '@/lib/types';
import type { Notify } from './App';
import { PlantDialog } from './PlantDialog';
import { Bed, Butterflies, Fireflies, LIGHTS, Lawn, MOST_BUTTERFLIES, ORDER, Plot, Sky, lightAt, type Light } from './Scene';
import { Icon, Screen } from './ui';

const BEDS = [
  { name: 'Great trees', of: 'goals for the year', add: 'Plant a goal for the year', period: 'year' },
  { name: 'Small trees', of: 'monthly', add: 'Plant a monthly goal', period: 'month' },
  { name: 'Bushes', of: 'weekly', add: 'Plant a weekly goal', period: 'week' },
  { name: 'Flowers', of: 'daily', add: 'Plant a daily goal', period: 'day' },
] as const;
const SHOW = { all: 'Everything', habit: 'Habits', goal: 'Goals' } as const;
const LIGHT_NAMES: Record<Light, string> = { morning: 'Morning', day: 'Day', sunset: 'Sunset', night: 'Night' };
/** How long the film of the garden growing takes. */
const FILM_MS = 7000;

const days = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 864e5);

export function Garden({ data, now, onEditHabit, onEditGoal, onAddGoal, onAddHabit, notify }: {
  data: View; now: string; onEditHabit: (h: Habit) => void; onEditGoal: (g: Goal) => void; onAddGoal: (name: string, period: Period) => void; onAddHabit: () => void; notify: Notify;
}) {
  const [show, setShow] = useState<keyof typeof SHOW>('all');
  const [light, setLight] = useState<Light>(() => lightAt(new Date().getHours()));
  const [picked, setPicked] = useState<string | null>(null);
  const [watered, setWatered] = useState<{ id: string; n: number }>({ id: '', n: 0 });
  /* Days after the first one, while looking back in time. */
  const [day, setDay] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const first = useMemo(() => firstPlanted(data, now), [data, now]), total = days(first, now), date = day === null ? now : addDays(first, day);
  const all = useMemo(() => plantings(data, date, now), [data, date, now]);
  const shown = all.filter(p => show === 'all' || (show === 'habit' ? p.habit : p.goal));
  const habits = data.habits.filter(h => !h.archived), done = habits.filter(h => countsAsDone(mark(h, data.log, date))).length;
  const thirsty = all.filter(p => p.thirsty), open = all.find(p => p.id === picked);

  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  function stop(at: number | null) { clearInterval(timer.current); setPlaying(false); setDay(at); }
  function play() {
    if (playing) return stop(day);
    const from = day ?? 0, begun = performance.now();
    setPlaying(true);
    setDay(from);
    timer.current = setInterval(() => {
      const at = Math.round(from + ((performance.now() - begun) / FILM_MS) * total);
      if (at >= total) stop(null); else setDay(at);
    }, 100);
  }

  const text = !all.length ? 'Every habit and every goal grows here as a plant of its own.'
    : <>{done ? `${plural(done, 'habit')} done today, so ${done === 1 ? 'a butterfly is' : done > MOST_BUTTERFLIES ? 'the butterflies are' : `${done} butterflies are`} out. ${done === habits.length ? 'That is all of them: look for the rainbow.' : `Do all ${habits.length} for a rainbow.`}` : 'Do a habit today and its plant gets water.'}{thirsty.length > 0 && ` ${thirsty.length === 1 ? `${thirsty[0]!.name} looks` : `${thirsty.length} plants look`} thirsty.`}</>;

  return (
    <Screen title="Your garden" text={text}
      controls={<button type="button" className="btn plant-btn" onClick={() => onAddGoal('', 'month')}><Icon d="M12 5v14M5 12h14" size={20} />Plant a goal</button>}
      band={all.length > 0 && <div className="picker" role="group" aria-label="Show in the garden">{Object.entries(SHOW).map(([k, name]) => <button type="button" key={k} aria-pressed={show === k} onClick={() => setShow(k as keyof typeof SHOW)}>{name}</button>)}</div>}
      below={
        <div className="park" data-light={light}>
          <Sky rainbow={done > 0 && done === habits.length} />
          <button type="button" className="light" onClick={() => setLight(LIGHTS[(LIGHTS.indexOf(light) + 1) % LIGHTS.length]!)} aria-label={`${LIGHT_NAMES[light]}. Change the light`}>{LIGHT_NAMES[light]}</button>
          {ORDER.map((size, i) => {
            const bed = BEDS[i]!, here = shown.filter(p => p.size === size);
            return (
              <Bed key={size} i={i} name={<>{bed.name} <span>{bed.of}</span></>}>
                {here.map(p => <Plot key={p.id} p={p} onPick={() => setPicked(p.id)} drops={day === null && p.waters.includes(watered.id) ? watered.n : 0} />)}
                {!here.length && day === null && <button type="button" className="empty-bed" onClick={() => (show === 'habit' ? onAddHabit() : onAddGoal('', bed.period))}><Icon d="M12 5v14M5 12h14" size={18} />{show === 'habit' ? (size === 'giant' ? 'Great trees are for goals' : 'Add a habit') : bed.add}</button>}
              </Bed>
            );
          })}
          <div className="tint" aria-hidden="true" />
          <Butterflies count={done} />
          {light === 'night' && <Fireflies />}
          {total > 6 && <div className="film">
            <button type="button" onClick={play} aria-label={playing ? 'Pause' : 'Watch it grow'}><Icon d={playing ? 'M9 6v12M15 6v12' : 'M8 5.5v13l10.5-6.5z'} size={22} /></button>
            <label><span>{day === null ? 'Watch it grow' : format(date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
              <input type="range" min={0} max={total} value={day ?? total} onChange={e => stop(Number(e.target.value) >= total ? null : Number(e.target.value))} /></label>
          </div>}
        </div>
      }>
      <p className="soft narrow">The longer something takes, the bigger it grows: daily habits and goals are flowers, weekly ones are bushes, monthly ones are small trees, and a goal for the year is a great tree. A habit you keep up gets more and more plants. Nothing here ever dies.</p>
      {open && <PlantDialog planting={open} data={data} now={now} onClose={() => setPicked(null)} notify={notify}
        onWater={id => setWatered(w => ({ id, n: w.n + 1 }))} onEdit={() => { setPicked(null); if (open.habit) onEditHabit(open.habit); else if (open.goal) onEditGoal(open.goal); }} />}
    </Screen>
  );
}

/** A look over the fence for the Today screen: everything in one row. */
export function GardenStrip({ data, now, watered, onOpen }: { data: View; now: string; watered: { id: string; n: number } | null; onOpen: () => void }) {
  const all = useMemo(() => plantings(data, now), [data, now]);
  /* Tall and small ones in turn, like in a real garden. */
  const mixed = useMemo((): Planting[] => { const tall = all.filter(p => p.size === 'giant' || p.size === 'tree'), low = all.filter(p => !tall.includes(p)); const out: Planting[] = []; while (tall.length || low.length) { const a = low.shift(), b = tall.shift(), c = low.length > tall.length ? low.shift() : undefined; out.push(...[a, b, c].filter(x => !!x)); } return out; }, [all]);
  return (
    <div className="park strip-park" data-light={lightAt(new Date().getHours())}>
      <Sky /><div className="bed"><Lawn i={3} decor={false} /><div className="plots">{mixed.map(p => <Plot key={p.id} p={p} short onPick={onOpen} drops={watered && p.waters.includes(watered.id) ? watered.n : 0} />)}</div></div>
      <div className="tint" aria-hidden="true" />
    </div>
  );
}
