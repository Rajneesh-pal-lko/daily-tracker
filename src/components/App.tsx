'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { browserStore } from '@/lib/browser-store';
import { newHabit, newId } from '@/lib/constants';
import { freshPlant } from '@/lib/garden';
import { CALENDAR_SCRIPT, combine } from '@/lib/calendar';
import type { Kind, Occasion } from '@/lib/occasions';
import { padIdOf } from '@/lib/pads';
import type { Goal, Period } from '@/lib/plan';
import { viewOf } from '@/lib/view';
import { withMarkers } from '@/lib/palette';
import { SIZE_OF, firstChoice } from '@/lib/rounds';
import { colorBrowserBar } from '@/lib/theme';
import type { Habit, KeyColor } from '@/lib/types';
import { saveWish, tracker, useHash, useToday, useTracker } from '@/lib/use-tracker';
import { asMoved, type GrownAs, type Wish } from '@/lib/wishes';
import { Connect } from './Connect';
import { Garden } from './Garden';
import { GoalDialog } from './GoalDialog';
import { HabitDialog } from './HabitDialog';
import { Habits } from './Habits';
import { Journal } from './Journal';
import { Month } from './Month';
import { Next } from './Next';
import { OccasionDialog, startWith } from './OccasionDialog';
import { Plans } from './Plans';
import { Progress } from './Progress';
import { Settings } from './Settings';
import { SyncStatus } from './SyncStatus';
import { Today } from './Today';
import { WishDialog } from './WishDialog';
import { Pads, Workpad } from './Workpad';
import { Icon, Mark, Screen } from './ui';
import { Year } from './Year';

const TABS = [
  { id: 'today', name: 'Today', icon: 'M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5' },
  { id: 'habits', name: 'Habits', icon: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01' },
  { id: 'next', name: 'Next', icon: 'M9.5 21h5M9 17.5h6c0-2 3-3.6 3-7.5a6 6 0 0 0-12 0c0 3.9 3 5.5 3 7.5z' },
  { id: 'plans', name: 'Plans', icon: 'M6 21V4h12l-2.5 4.5L18 13H6' },
  { id: 'garden', name: 'Garden', icon: 'M12 21v-9M12 14c0-5-3-7-8-7 0 5 3 7 8 7zM12 12c0-5 3-8 8-8 0 5-3 8-8 8z' },
  { id: 'month', name: 'Month', icon: 'M4 6h16v14H4zM4 11h16M8 3v4M16 3v4' },
  { id: 'year', name: 'Year', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
  { id: 'progress', name: 'Progress', icon: 'M5 20v-6M12 20V9M19 20V4' },
  { id: 'journal', name: 'Journal', icon: 'M6 4h12v16H6zM9.5 9h5M9.5 13h5' },
] as const;
/* The four marks a square can have are also the logo. */
const LOGO = [
  { label: '', color: '#FF7A59', kind: 'done' }, { label: '', color: '#4DB2FF', kind: 'partly' },
  { label: '', color: '#A78BFA', kind: 'rest' }, { label: '', color: '#3CCB7F', kind: 'done' },
] satisfies KeyColor[];
type Tab = (typeof TABS)[number]['id'] | 'settings';
export type Notify = (text: string, undo?: () => void) => void;

export function App() {
  const state = useTracker();
  const now = useToday();
  const hash = useHash().slice(1);
  const tab: Tab = TABS.find(t => t.id === hash)?.id ?? (hash === 'settings' ? 'settings' : hash === 'goals' ? 'habits' : 'today');
  /* null means "today", so the page moves on by itself after midnight. */
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ habit: Habit; isNew: boolean; from?: Wish } | null>(null);
  const [planting, setPlanting] = useState<{ goal: Goal; isNew: boolean; from?: Wish } | null>(null);
  const [planning, setPlanning] = useState<{ plan: Occasion; isNew: boolean; from?: Wish } | null>(null);
  const [wishing, setWishing] = useState<{ wish: Wish; isNew: boolean } | null>(null);
  const [writing, setWriting] = useState<{ id: string; name: string } | null>(null);
  /* Whether other events from Google Calendar show here. Kept on this device. */
  const [events, setEvents] = useState(() => browserStore.get<boolean>('events') ?? true);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback<Notify>((text, undo) => {
    setToast({ text, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(colorBrowserBar, []);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/sw.js`).catch(() => {});
  }, []);

  /* A connect link holds the private key, so it leaves the address bar as soon as it has been read. */
  const { mode, loaded } = state;
  const { data, google } = useMemo(() => {
    const view = viewOf(state.data, now), all = combine(view.occasions, state.calendar), shown = events ? all : { ...all, others: [] };
    return { data: { ...view, occasions: all.occasions, wishes: asMoved(view.wishes, all.occasions), habits: withMarkers(view.habits) }, google: shown };
  }, [state.data, state.calendar, events, now]);
  useEffect(() => {
    if (mode !== 'boot' && location.hash.startsWith('#connect=')) history.replaceState(null, '', location.pathname);
  }, [mode]);

  const pads = useMemo(() => ({ textOf: (id: string) => data.pads[padIdOf(data.wishes, id)] ?? '', open: (id: string, name: string) => setWriting({ id: padIdOf(data.wishes, id), name }) }), [data.pads, data.wishes]);

  const go = (t: Tab | 'goals') => { location.hash = t; scrollTo(0, 0); };
  const pickDay = (d: string) => setPicked(d === now ? null : d);
  const openDay = (d: string) => { pickDay(d); go('today'); };
  const add = (rhythm: Partial<Habit> = {}, from?: Wish) => { const h = { ...newHabit(), ...rhythm }; setEditing({ habit: withMarkers([...data.habits, h]).at(-1)!, isNew: true, from }); };
  const edit = (habit: Habit) => setEditing({ habit, isNew: false });
  const plant = (name: string, period: Period, habits: string[] = [], part: Partial<Goal> = {}, from?: Wish) => {
    const p = period === 'own' ? 'month' : period;
    setPlanting({ isNew: true, from, goal: { id: newId(), name, plant: freshPlant(data, SIZE_OF[p]), reward: '', period, repeat: p === 'day' || p === 'week', ...firstChoice(p, now), habits, steps: [], ...part } });
  };
  const addPlan = (start = now, kind: Kind = 'trip', part: Partial<Occasion> = {}, from?: Wish) => setPlanning({ isNew: true, from, plan: { id: newId(), name: '', start, end: start, time: '', place: '', note: '', todo: [], ...startWith(kind), ...part } });
  /* Something from the Next list also shows as a task among the plans. */
  const editPlan = (plan: Occasion) => { const wish = data.wishes.find(w => w.id === plan.id); if (wish) editWish(wish); else setPlanning({ plan, isNew: false }); };
  const editWish = (wish: Wish) => setWishing({ wish, isNew: false });
  /** Opens the dialog for what it becomes, with everything that is already known. */
  const start = (w: Wish, as: GrownAs) => {
    const { name, date, todo, note } = w;
    if (as === 'habit') add({ name }, w);
    else if (as === 'goal') plant(name, date > now ? 'own' : 'month', [], { repeat: false, steps: todo, ...(date > now ? { start: now, end: date } : {}) }, w);
    else addPlan(date || now, w.kind === 'visit' ? 'trip' : 'other', { name, note, todo, time: w.time }, w);
  };
  const started = (w: Wish | undefined, as: GrownAs, id: string) => w && (() => { saveWish({ ...w, grew: { as, id } }); notify(`Started: ${w.name}. It is under ${{ goal: 'Goals', habit: 'Habits', plan: 'Plans' }[as]} now.`); });
  const editGoal = (goal: Goal) => setPlanting({ goal, isNew: false });
  const leave = () => { if (tracker.disconnect()) go('today'); else notify('Some changes are not in your sheet yet. Wait until they are saved.'); };

  const ready = (mode === 'live' || mode === 'sample') && loaded;
  const props = { data, now }, oldScript = mode === 'live' && (data.script ?? 1) < CALENDAR_SCRIPT;

  let screen;
  if (mode === 'new') screen = <Connect notify={notify} />;
  else if (!ready) screen = (
    <Screen title="My daily tracker" text="Opening your tracker…">
      {state.failed === 'load' && <div className="card stack"><h2>Could not open your Google Sheet</h2><p>{state.error}</p>
        <div className="chips"><button type="button" className="btn" onClick={() => tracker.retry()}>Try again</button><button type="button" className="btn alt" onClick={leave}>Connect again</button></div></div>}
    </Screen>
  );
  else if (tab === 'today') screen = <Today {...props} date={picked ?? now} onDate={pickDay} onAdd={() => add()} onManage={() => go('habits')} onGoals={() => go('goals')} onGarden={() => go('garden')} google={google} onPlans={() => go('plans')} onEditPlan={editPlan} onAddTask={(name, day) => addPlan(day, 'task', { name })} onNext={() => go('next')} notify={notify} />;
  else if (tab === 'next') screen = <Next {...props} google={google} onEdit={editWish} onAdd={wish => setWishing({ wish, isNew: true })} onStart={start} onEditGoal={editGoal} onEditHabit={edit} onEditPlan={editPlan} notify={notify} />;
  else if (tab === 'plans') screen = <Plans google={google} now={now} canConnect={oldScript} onConnect={() => go('settings')} onAdd={addPlan} onEdit={editPlan} />;
  else if (tab === 'habits') screen = <Habits {...props} view={hash === 'goals' ? 'goals' : 'habits'} onView={go} onAdd={add} onEdit={edit} onAddGoal={plant} onEditGoal={editGoal} />;
  else if (tab === 'garden') screen = <Garden {...props} onEditHabit={edit} onEditGoal={editGoal} onAddGoal={plant} onAddHabit={() => add()} notify={notify} />;
  else if (tab === 'month') screen = <Month {...props} google={google} onPlans={() => go('plans')} onOpenDay={openDay} onAdd={() => add()} notify={notify} />;
  else if (tab === 'year') screen = <Year {...props} onAdd={() => add()} onEdit={edit} onOpenDay={openDay} notify={notify} />;
  else if (tab === 'progress') screen = <Progress {...props} />;
  else if (tab === 'journal') screen = <Journal data={data} onOpenDay={openDay} />;
  else screen = <Settings {...props} live={mode === 'live'} calendar={state.calendar} events={events} onEvents={on => { setEvents(on); browserStore.set('events', on); }} onLeave={leave} />;

  return (
    <Pads value={pads}>
      <header className={ready ? 'side' : 'side bare'}>
        <div className="brand"><span aria-hidden="true">{LOGO.map(k => <Mark key={k.color} mark={k} />)}</span>Daily tracker</div>
        {ready && <nav aria-label="Sections">{TABS.map(t => <button type="button" key={t.id} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(t.id)}><Icon d={t.icon} size={22} />{t.name}</button>)}</nav>}
        <SyncStatus state={state} onLeave={leave} />
        {ready && <button type="button" className="gear" aria-label="Settings" aria-current={tab === 'settings' ? 'page' : undefined} onClick={() => go('settings')}><Icon d="M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5" size={22} /><span>Settings</span></button>}
      </header>
      <div className="page">{screen}</div>
      {editing && <HabitDialog key={editing.habit.id} {...editing} habits={data.habits} goals={data.plan.goals} onClose={() => setEditing(null)} onSaved={started(editing.from, 'habit', editing.habit.id)} onNewGoal={id => plant('', 'month', [id])} notify={notify} />}
      {planting && <GoalDialog key={planting.goal.id} {...planting} now={now} freshPlant={size => freshPlant(data, size)} habits={data.habits.filter(h => !h.archived)} onClose={() => setPlanting(null)} onSaved={started(planting.from, 'goal', planting.goal.id)} onAddHabit={() => { setPlanting(null); add(); }} notify={notify} />}
      {planning && <OccasionDialog key={planning.plan.id} {...planning} auto={!!state.calendar?.on} onClose={() => setPlanning(null)} onSaved={started(planning.from, 'plan', planning.plan.id)} notify={notify} />}
      {wishing && <WishDialog key={wishing.wish.id} {...wishing} now={now} auto={!!state.calendar?.on} onClose={() => setWishing(null)} notify={notify} />}
      {writing && <Workpad key={writing.id} {...writing} text={data.pads[writing.id] ?? ''} onClose={() => setWriting(null)} notify={notify} />}
      {toast && <div id="toast" role="status"><span>{toast.text}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}</div>}
    </Pads>
  );
}
