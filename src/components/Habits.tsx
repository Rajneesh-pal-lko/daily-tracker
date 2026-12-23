import { useMemo, useState, type ReactNode } from 'react';
import { plural } from '@/lib/constants';
import { MONTHS, addDays, format, monday, monthDays } from '@/lib/dates';
import { flowerOf, habitGrowth, plantsOf } from '@/lib/garden';
import { PERIODS, duePerDay, howOften, isDaily, type Goal, type Period, type View } from '@/lib/plan';
import { dates } from '@/lib/occasions';
import { PERIOD_NAMES, isOver, lastMonths } from '@/lib/rounds';
import { numberOf, type Plant } from '@/lib/species';
import { firstDay, isMissed, mark, soFar, streak, timesDone } from '@/lib/stats';
import type { Habit } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import { Drop, Fill, GoalCard } from './GoalCard';
import { PlantArt } from './plants/PlantArt';
import { Icon, Mark, Screen, paint } from './ui';

type Rhythm = 'day' | 'week' | 'month';
const RHYTHMS: { id: Rhythm; is: (h: Habit) => boolean; about: string; start: Partial<Habit> }[] = [
  { id: 'day', is: isDaily, about: 'Every day. In the garden they are flowers.', start: { goal: 7 } },
  { id: 'week', is: h => !h.monthly && h.goal < 7, about: 'A few days a week, on any day you like. In the garden they are bushes.', start: { goal: 3 } },
  { id: 'month', is: h => !!h.monthly, about: 'A few days a month. In the garden they are small trees.', start: { goal: 1, monthly: 4 } },
];
const GOALS: Record<Period, { about: string; ideas: string[] }> = {
  day: { about: 'For one day, or every day.', ideas: ['Finish one important task', 'All my habits today', 'No phone after 10 pm'] },
  week: { about: 'From Monday to Sunday.', ideas: ['Exercise three times', 'Call my parents', 'Cook at home four times'] },
  month: { about: 'For one month, or every month.', ideas: ['Read two books', 'Save some money', 'Learn 100 new words'] },
  year: { about: 'The big ones. Each is a great tree.', ideas: ['Read 12 books', 'Run a half marathon', 'Learn a language'] },
  own: { about: 'With a start and a finish that you choose.', ideas: ['Run 10 km'] },
};

export function Habits({ data, now, view, onView, onAdd, onEdit, onAddGoal, onEditGoal }: {
  data: View; now: string; view: 'habits' | 'goals'; onView: (v: 'habits' | 'goals') => void;
  onAdd: (rhythm?: Partial<Habit>) => void; onEdit: (h: Habit) => void; onAddGoal: (name: string, period: Period) => void; onEditGoal: (g: Goal) => void;
}) {
  const [habitsOf, setHabitsOf] = useState<Rhythm | 'all'>('all'), [goalsOf, setGoalsOf] = useState<Period | 'all'>('all');
  const active = data.habits.filter(h => !h.archived), archived = data.habits.filter(h => h.archived), { goals } = data.plan;
  const plants = useMemo(() => plantsOf(data.habits.filter(h => !h.archived)), [data.habits]);
  const goalsView = view === 'goals';

  /** Swaps a habit with the next one of its own group. */
  function move(group: Habit[], i: number, by: number) {
    const a = group[i]?.id, b = group[i + by]?.id;
    if (!a || !b) return;
    tracker.change({ t: 'order', ids: [...active, ...archived].map(h => (h.id === a ? b : h.id === b ? a : h.id)) });
  }

  const tabs = goalsView
    ? [{ id: 'all' as const, name: 'All', count: goals.length }, ...PERIODS.map(id => ({ id, name: PERIOD_NAMES[id], count: goals.filter(g => g.period === id).length })).filter(t => t.id !== 'own' || t.count)]
    : [{ id: 'all' as const, name: 'All', count: active.length }, ...RHYTHMS.map(r => ({ id: r.id, name: PERIOD_NAMES[r.id], count: active.filter(r.is).length }))];
  const picked = goalsView ? goalsOf : habitsOf;

  return (
    <Screen title="Habits and goals" text={goalsView ? 'What you want to reach today, this week, this month and this year.' : 'What you do again and again. Each habit has a plant in your garden.'}
      controls={goalsView ? <button type="button" className="btn plant-btn" onClick={() => onAddGoal('', goalsOf === 'all' ? 'month' : goalsOf)}><Icon d="M12 5v14M5 12h14" size={20} />Plant a goal</button>
        : <button type="button" className="btn plant-btn" onClick={() => onAdd(RHYTHMS.find(r => r.id === habitsOf)?.start)}><Icon d="M12 5v14M5 12h14" size={20} />Add a habit</button>}
      band={<div className="views">
        <div className="switch" role="group" aria-label="Habits or goals"><button type="button" aria-pressed={!goalsView} onClick={() => onView('habits')}>Habits</button><button type="button" aria-pressed={goalsView} onClick={() => onView('goals')}>Goals</button></div>
        <div className="picker" role="group" aria-label="Category">{tabs.map(t => <button type="button" key={t.id} aria-pressed={picked === t.id} onClick={() => { if (goalsView) setGoalsOf(t.id); else if (t.id !== 'year' && t.id !== 'own') setHabitsOf(t.id); }}>{t.name}<small>{t.count}</small></button>)}</div>
      </div>}>
      <div className={goalsView && goalsOf === 'all' ? 'categories board' : 'stack categories'}>
        {!goalsView && RHYTHMS.filter(r => habitsOf === 'all' || habitsOf === r.id).map(r => {
          const list = active.filter(r.is);
          return (
            <Category key={r.id} name={PERIOD_NAMES[r.id]} about={r.about} add={`Add a ${PERIOD_NAMES[r.id].toLowerCase()} habit`} onAdd={() => onAdd(r.start)} empty={!list.length && `No ${PERIOD_NAMES[r.id].toLowerCase()} habits yet.`}>
              <div className="habit-cards">{list.map((h, i) => <HabitCard key={h.id} h={h} plant={plants.get(h.id)!} data={data} now={now} rhythm={r.id} onEdit={() => onEdit(h)} onUp={i ? () => move(list, i, -1) : undefined} onDown={i < list.length - 1 ? () => move(list, i, 1) : undefined} />)}</div>
            </Category>
          );
        })}
        {goalsView && PERIODS.filter(p => (goalsOf === 'all' ? p !== 'own' || goals.some(g => g.period === p) : goalsOf === p)).map(p => {
          const list = goals.filter(g => g.period === p), open = list.filter(g => !isOver(g, now)), over = list.filter(g => isOver(g, now));
          return (
            <Category key={p} name={PERIOD_NAMES[p]} about={GOALS[p].about} add={p === 'own' ? 'Plant a goal' : `Plant a ${PERIOD_NAMES[p].toLowerCase()} goal`} onAdd={() => onAddGoal('', p)}
              empty={!open.length && <span className="chips">{GOALS[p].ideas.map(i => <button type="button" className="chip" key={i} onClick={() => onAddGoal(i, p)}>{i}</button>)}</span>}>
              {open.length > 0 && <div className="goals">{open.map(g => <GoalCard key={g.id} goal={g} data={data} now={now} onEdit={() => onEditGoal(g)} />)}</div>}
              {over.length > 0 && <details><summary>Earlier ({over.length})</summary><div className="goals">{over.map(g => <GoalCard key={g.id} goal={g} data={data} now={now} onEdit={() => onEditGoal(g)} />)}</div></details>}
            </Category>
          );
        })}
        {!goalsView && habitsOf === 'all' && archived.length > 0 && <section className="card"><h2>Archived</h2><p className="soft">Hidden from your day. Their history is kept.</p>
          {archived.map(h => <div className="line" key={h.id}><h4>{h.name}</h4><button type="button" className="btn alt" onClick={() => tracker.change({ t: 'habit', habit: { ...h, archived: false } }, 50)}>Restore</button></div>)}</section>}
      </div>
    </Screen>
  );
}

function Category({ name, about, add, onAdd, empty, children }: { name: string; about: string; add: string; onAdd: () => void; empty: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={name}>
      <div className="head"><div><h2>{name}</h2><p className="soft">{about}</p></div><button type="button" className="btn alt" aria-label={add} onClick={onAdd}><Icon d="M12 5v14M5 12h14" size={18} />Add</button></div>
      {empty && <p className="none">{empty}</p>}
      {children}
    </section>
  );
}

function HabitCard({ h, plant, data, now, rhythm, onEdit, onUp, onDown }: { h: Habit; plant: Plant; data: View; now: string; rhythm: Rhythm; onEdit: () => void; onUp?: () => void; onDown?: () => void }) {
  const s = streak(h, data.log, now), waters = data.plan.goals.filter(g => g.habits.includes(h.id) && !isOver(g, now)), g = habitGrowth(h, data.log, now);
  return (
    <article className="card habit-card" aria-label={h.name} style={paint(h.key[0]?.color)}>
      <PlantArt plant={plant} grown={g.grown} flowers={g.flowers} flower={flowerOf(plant)} seed={numberOf(h.id)} thirsty={g.thirsty} />
      <div className="about"><h3>{h.name}</h3>
        <p className="soft">{[h.start > now ? `${howOften(h)}, from ${dates({ start: h.start, end: h.start }, now)}` : soFar(h, data.log, now) || howOften(h), s.run > 1 && `${plural(s.run, s.unit)} in a row`].filter(Boolean).join(' · ')}</p>
        {waters.length > 0 ? <p className="soft waters"><Drop />{waters.map(w => w.name).join(', ')}</p>
          : <button type="button" className="link small" aria-label={`Choose a goal for ${h.name}`} onClick={onEdit}>Choose a goal for it</button>}
      </div>
      <History h={h} data={data} now={now} rhythm={rhythm} />
      <div className="chips nowrap">
        <button type="button" className="btn alt" aria-label={`Move ${h.name} up`} disabled={!onUp} onClick={onUp}>↑</button>
        <button type="button" className="btn alt" aria-label={`Move ${h.name} down`} disabled={!onDown} onClick={onDown}>↓</button>
        <button type="button" className="btn alt" aria-label={`Edit ${h.name}`} onClick={onEdit}>Edit</button>
      </div>
    </article>
  );
}

/** What went before, in the habit's own rhythm: days for a daily one, weeks for a weekly one and months for a monthly one. */
function History({ h, data, now, rhythm }: { h: Habit; data: View; now: string; rhythm: Rhythm }) {
  if (rhythm === 'day') return (
    <div className="history days14" role="img" aria-label="The last 14 days">{Array.from({ length: 14 }, (_, i) => addDays(now, i - 13)).map(d => <span key={d}><Mark mark={mark(h, data.log, d)} /><small>{format(d, { weekday: 'narrow' })}</small></span>)}</div>
  );
  const first = firstDay(h, data.log, now);
  const spans = rhythm === 'week' ? Array.from({ length: 8 }, (_, i) => monday(addDays(now, (i - 7) * 7))).map((w, i) => ({ days: Array.from({ length: 7 }, (_, d) => addDays(w, d)), due: h.goal, /* The month, under its first week. */ name: i === 0 || Number(w.slice(8)) <= 7 ? MONTHS[Number(w.slice(5, 7)) - 1]! : '\u00a0' }))
    : lastMonths(now, 6).map(m => ({ days: monthDays(m), due: h.monthly ?? duePerDay(h, `${m}-01`) * 30, name: MONTHS[Number(m.slice(5)) - 1]! }));
  const missed = spans.map(s => isMissed(h, data.log, s.days, now)), n = missed.filter(Boolean).length;
  return <div className="history" role="img" aria-label={`${rhythm === 'week' ? 'The last 8 weeks' : 'The last 6 months'}${n ? `, ${n} not done` : ''}`}>{spans.map((s, i) => <Fill key={s.days[0]} share={s.days.at(-1)! < first ? 0 : timesDone(h, data.log, s.days) / s.due} name={s.name} missed={missed[i]} />)}</div>;
}
