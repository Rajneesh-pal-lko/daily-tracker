import { useEffect, useMemo, useRef, useState } from 'react';
import { browserStore } from '@/lib/browser-store';
import { plural } from '@/lib/constants';
import { addDays, format, parse } from '@/lib/dates';
import { firstPlanted, plantings } from '@/lib/garden';
import type { Goal, Period, View } from '@/lib/plan';
import type { Size } from '@/lib/species';
import { countsAsDone, mark } from '@/lib/stats';
import type { Habit } from '@/lib/types';
import type { Notify } from './App';
import { Meadow } from './garden/Meadow';
import { guestList } from './garden/guests';
import { LIGHTS, LIGHT_NAMES, lightAt, type Light } from './garden/light';
import { PlantDialog } from './PlantDialog';
import { Icon, Screen } from './ui';

const BEDS: Record<Size, { name: string; of: string; add: string; period: Period }> = {
  giant: { name: 'Great trees', of: 'goals for the year', add: 'Plant a goal for the year', period: 'year' },
  tree: { name: 'Small trees', of: 'monthly', add: 'Plant a monthly goal', period: 'month' },
  bush: { name: 'Bushes', of: 'weekly', add: 'Plant a weekly goal', period: 'week' },
  flower: { name: 'Flowers', of: 'daily', add: 'Plant a daily goal', period: 'day' },
};
const SHOW = { all: 'Everything', habit: 'Habits', goal: 'Goals' } as const;
const PLUS = 'M12 5v14M5 12h14';
/** How long the film of the garden growing takes. */
const FILM_MS = 9000;
const MOST_BUTTERFLIES = 8;

/* How you like to look at it is kept on this device. */
interface Look { how: 'natural' | 'rows'; names: Record<'natural' | 'rows', boolean> }
const LOOK: Look = { how: 'natural', names: { natural: false, rows: true } };

const days = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 864e5);

export function Garden({ data, now, onEditHabit, onEditGoal, onAddGoal, onAddHabit, notify }: {
  data: View; now: string; onEditHabit: (h: Habit) => void; onEditGoal: (g: Goal) => void; onAddGoal: (name: string, period: Period) => void; onAddHabit: () => void; notify: Notify;
}) {
  const [look, setLook] = useState<Look>(() => ({ ...LOOK, ...browserStore.get<Look>('garden') }));
  const [show, setShow] = useState<keyof typeof SHOW>('all');
  const [light, setLight] = useState<Light>(() => lightAt(new Date().getHours()));
  const [moving, setMoving] = useState(true);
  const [guests, setGuests] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [watered, setWatered] = useState<{ id: string; n: number }>({ id: '', n: 0 });
  /* Days after the first one, while looking back in time. */
  const [day, setDay] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const first = useMemo(() => firstPlanted(data, now), [data, now]), total = days(first, now), date = day === null ? now : addDays(first, day);
  const everything = useMemo(() => plantings(data, now), [data, now]), all = useMemo(() => plantings(data, date, now), [data, date, now]);
  const hidden = useMemo(() => new Set(all.filter(p => (show === 'habit' ? p.goal : show === 'goal' ? p.habit : false)).map(p => p.id)), [all, show]);
  const habits = data.habits.filter(h => !h.archived), done = habits.filter(h => countsAsDone(mark(h, data.log, date))).length, extra = Math.min(done, MOST_BUTTERFLIES);
  const thirsty = all.filter(p => p.thirsty), open = all.find(p => p.id === picked), names = look.names[look.how];

  function change(part: Partial<Look>) { const next = { ...look, ...part }; setLook(next); browserStore.set('garden', next); }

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

  const text = !all.length ? 'Every habit and every goal grows here.'
    : <>{done ? `${plural(done, 'habit')} done today, so ${extra === 1 ? 'one more butterfly is' : `${extra} more butterflies are`} out. ${done === habits.length ? 'That is all of them: look for the rainbow.' : `Do all ${habits.length} for a rainbow.`}` : 'Do a habit today, and one more flower opens.'}{thirsty.length > 0 && ` ${thirsty.length === 1 ? `${thirsty[0]!.name} looks` : `${thirsty.length} plants look`} thirsty.`}</>;
  const add = (size: Size) => <button type="button" className="empty-bed" onClick={() => (show === 'habit' ? onAddHabit() : onAddGoal('', BEDS[size].period))}><Icon d={PLUS} size={18} />{show === 'habit' ? 'Add a habit' : BEDS[size].add}</button>;

  return (
    <div className="garden-screen">
      <Screen title="Your garden" text={text}
        controls={<button type="button" className="btn plant-btn" onClick={() => onAddGoal('', 'month')}><Icon d={PLUS} size={20} />Plant a goal</button>}
        band={<div className="views">
          <div className="switch" role="group" aria-label="How it is planted"><button type="button" aria-pressed={look.how === 'natural'} onClick={() => change({ how: 'natural' })}>Natural</button><button type="button" aria-pressed={look.how === 'rows'} onClick={() => change({ how: 'rows' })}>In rows</button></div>
          <div className="picker" role="group" aria-label="Show in the garden">{Object.entries(SHOW).map(([k, name]) => <button type="button" key={k} aria-pressed={show === k} onClick={() => setShow(k as keyof typeof SHOW)}>{name}</button>)}</div>
        </div>}
        below={
          <div className="stage">
            <div className="tools">
              <button type="button" aria-pressed={names} onClick={() => change({ names: { ...look.names, [look.how]: !names } })}><Icon d="M4 7h11l5 5-5 5H4zM8 12h.01" size={18} />{names ? 'Hide names' : 'Show names'}</button>
              <button type="button" onClick={() => setLight(LIGHTS[(LIGHTS.indexOf(light) + 1) % LIGHTS.length]!)} aria-label={`${LIGHT_NAMES[light]}. Change the light`}>{LIGHT_NAMES[light]}</button>
              <button type="button" className="only-icon" onClick={() => setMoving(!moving)} aria-label={moving ? 'Stop the movement' : 'Let it move'}><Icon d={moving ? 'M9 6v12M15 6v12' : 'M8 5.5v13l10.5-6.5z'} size={18} /></button>
            </div>
            <Meadow key={look.how} how={look.how} plantings={all} all={everything} hidden={hidden} light={light} names={names} moving={moving} done={extra} rainbow={done > 0 && done === habits.length} watered={day === null ? watered : null} onPick={p => setPicked(p.id)} onGuests={setGuests}>
              {rows => rows.map(r => <div key={r.size} className="row-sign" style={{ top: r.top }}><h2>{BEDS[r.size].name} <span>{BEDS[r.size].of}</span></h2>{day === null && !all.some(p => p.size === r.size && !hidden.has(p.id)) && add(r.size)}</div>)}
            </Meadow>
            {look.how === 'natural' && all.length === hidden.size && day === null && <div className="empty-garden">{add('tree')}</div>}
            {total > 6 && <div className="film">
              <button type="button" onClick={play} aria-label={playing ? 'Pause' : 'Watch it grow'}><Icon d={playing ? 'M9 6v12M15 6v12' : 'M8 5.5v13l10.5-6.5z'} size={22} /></button>
              <label><span>{day === null ? 'Watch it grow' : format(date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <input type="range" min={0} max={total} value={day ?? total} onChange={e => stop(Number(e.target.value) >= total ? null : Number(e.target.value))} /></label>
            </div>}
          </div>
        }>
        {guests.length > 0 && <p className="guests"><b>In the garden now:</b> {guestList(guests)}. Others come by every time you open it.</p>}
        <p className="soft narrow">Every day you do a habit, one more flower opens, and each goal it helps gets water. Twenty small flowers join into four big ones, and twenty big ones into four very big ones, so a whole year fits in. Weekly habits also grow a bush, and monthly ones a small tree. A goal for the year is a great tree. Nothing here ever dies.</p>
        {open && <PlantDialog planting={open} data={data} now={now} onClose={() => setPicked(null)} notify={notify}
          onWater={id => setWatered(w => ({ id, n: w.n + 1 }))} onEdit={() => { setPicked(null); if (open.habit) onEditHabit(open.habit); else if (open.goal) onEditGoal(open.goal); }} />}
      </Screen>
    </div>
  );
}

/** A look over the fence for the Today screen. */
export function GardenStrip({ data, now, watered, onOpen }: { data: View; now: string; watered: { id: string; n: number } | null; onOpen: () => void }) {
  const all = useMemo(() => plantings(data, now), [data, now]);
  return <Meadow how="strip" plantings={all} all={all} light={lightAt(new Date().getHours())} names={false} watered={watered} onPick={onOpen} />;
}
