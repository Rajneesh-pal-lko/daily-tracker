'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Habit } from '@/lib/types';
import { newHabit } from '@/lib/constants';
import { tracker, useToday, useTracker } from '@/lib/use-tracker';
import { Connect } from './Connect';
import { HabitDialog } from './HabitDialog';
import { Habits } from './Habits';
import { Journal } from './Journal';
import { Month } from './Month';
import { SyncStatus } from './SyncStatus';
import { Today } from './Today';
import { Hero, Screen } from './ui';
import { Year } from './Year';

const TABS = ['Today', 'Month', 'Year', 'Journal', 'Habits'] as const;
type Tab = (typeof TABS)[number];
export type Notify = (text: string, undo?: () => void) => void;

export function App() {
  const state = useTracker();
  const now = useToday();
  const [tab, setTab] = useState<Tab>('Today');
  /* null means "today", so the page moves on by itself after midnight. */
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ habit: Habit; isNew: boolean } | null>(null);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback<Notify>((text, undo) => {
    setToast({ text, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/sw.js`).catch(() => {});
  }, []);

  const go = (t: Tab) => { setTab(t); scrollTo(0, 0); };
  const pickDay = (d: string) => setPicked(d === now ? null : d);
  const openDay = (d: string) => { pickDay(d); go('Today'); };
  const add = () => setEditing({ habit: newHabit(), isNew: true });
  const edit = (habit: Habit) => setEditing({ habit, isNew: false });
  const leave = () => { if (tracker.disconnect()) go('Today'); else notify('Some changes are not in your sheet yet. Wait until they are saved.'); };

  const { mode, data, loaded } = state;
  const ready = (mode === 'live' || mode === 'sample') && loaded;
  const props = { data, now };

  let screen;
  if (mode === 'new') screen = <Connect notify={notify} />;
  else if (!ready) screen = (
    <Screen hero={<Hero title="My daily tracker" text="Opening your tracker…" />}>
      {state.failed === 'load' && <div className="card stack"><h2>Could not open your Google Sheet</h2><p>{state.error}</p>
        <div className="chips"><button type="button" className="btn" onClick={() => tracker.retry()}>Try again</button><button type="button" className="btn alt" onClick={leave}>Connect again</button></div></div>}
    </Screen>
  );
  else if (tab === 'Today') screen = <Today {...props} date={picked ?? now} onDate={pickDay} onAdd={add} />;
  else if (tab === 'Month') screen = <Month {...props} onOpenDay={openDay} />;
  else if (tab === 'Year') screen = <Year {...props} onAdd={add} onEdit={edit} notify={notify} />;
  else if (tab === 'Journal') screen = <Journal data={data} onOpenDay={openDay} />;
  else screen = <Habits data={data} onAdd={add} onEdit={edit} onLeave={mode === 'live' ? leave : undefined} />;

  return (
    <>
      <header className="bar"><div className="wrap top">
        <div className="brand">My daily tracker</div>
        {ready && <nav aria-label="Sections">{TABS.map(t => <button type="button" key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => go(t)}>{t}</button>)}</nav>}
        <SyncStatus state={state} onLeave={leave} />
      </div></header>
      {screen}
      {editing && <HabitDialog key={editing.habit.id} {...editing} onClose={() => setEditing(null)} notify={notify} />}
      {toast && <div id="toast" role="status"><span>{toast.text}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}</div>}
    </>
  );
}
