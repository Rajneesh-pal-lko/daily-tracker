import { useState } from 'react';
import { ahead, groups } from '@/lib/agenda';
import type { Combined } from '@/lib/calendar';
import { plural } from '@/lib/constants';
import { plantings } from '@/lib/garden';
import type { Occasion } from '@/lib/occasions';
import type { Goal, View } from '@/lib/plan';
import { streak } from '@/lib/stats';
import type { Habit } from '@/lib/types';
import { WISH_KINDS, byTurn, isOpen, newWish, tasksOf, type GrownAs, type Wish, type WishKind } from '@/lib/wishes';
import type { Notify } from './App';
import { KindSign } from './PlanCard';
import { QuickAdd } from './QuickAdd';
import { StartedCard, WISH_LOOKS, WishCard } from './WishCard';
import { Chip, Screen, paint } from './ui';

/** Finished ones to show at most. */
const MOST_DONE = 100;

export function Next({ data, now, google, onEdit, onAdd, onStart, onEditGoal, onEditHabit, onEditPlan, notify }: {
  data: View; now: string; google: Combined; onEdit: (w: Wish) => void; onAdd: (w: Wish) => void; onStart: (w: Wish, as: GrownAs) => void;
  onEditGoal: (g: Goal) => void; onEditHabit: (h: Habit) => void; onEditPlan: (o: Occasion) => void; notify: Notify;
}) {
  const [show, setShow] = useState<WishKind | 'all'>('all');
  const all = data.wishes, open = all.filter(isOpen), kinds = WISH_KINDS.filter(k => open.some(w => w.kind === k)), only = kinds.some(k => k === show) ? show : 'all';
  const wanted = all.filter(w => only === 'all' || w.kind === only), some = wanted.filter(isOpen);
  const dated = groups(ahead(tasksOf(some), [], now).next, now), someday = some.filter(w => !w.date).sort(byTurn);
  const started = wanted.filter(w => w.grew && !w.done).sort(byTurn), done = wanted.filter(w => w.done).sort((a, b) => b.done!.localeCompare(a.done!) || byTurn(a, b));
  const plants = started.length ? plantings(data, now) : [];
  const card = (w: Wish) => <WishCard key={w.id} wish={w} now={now} onEdit={() => onEdit(w)} onStart={as => onStart(w, as)} notify={notify} />;

  const left = dated.length > 0 || started.length > 0;
  const later = <section aria-label="Someday"><h2>Someday</h2><p className="soft">No date yet. The star puts something first, and on Today.</p>
    {someday.length > 0 ? <div className="plan-list wide">{someday.map(card)}</div> : <p className="none">Nothing here. Add whatever comes to mind, and plan it another day.</p>}</section>;
  const finished = done.length > 0 && <details><summary>Done ({done.length})</summary><div className="plan-list wide">{done.slice(0, MOST_DONE).map(card)}</div></details>;

  return (
    <Screen title="What’s next" text={open.length ? `${plural(open.length, 'thing')} to learn, do or get. Add it now, plan it when you are ready.` : 'Things to learn, do or get. Add them now, plan them when you are ready.'}
      band={<QuickAdd now={now} dated onMore={name => onAdd(newWish(name))} notify={notify} />}>
      {kinds.length > 1 && <div className="chips sorts" role="group" aria-label="Show">{(['all', ...kinds] as const).map(k => <Chip key={k} pressed={only === k} onClick={() => setShow(k)}>{k !== 'all' && <i style={paint(WISH_LOOKS[k].color)} />}{k === 'all' ? 'Everything' : WISH_LOOKS[k].to}<small>{k === 'all' ? open.length : open.filter(w => w.kind === k).length}</small></Chip>)}</div>}
      {!all.length ? <section className="wish-ideas" aria-label="Ideas">{WISH_KINDS.map(k => (
        <div key={k} className="card"><KindSign look={WISH_LOOKS[k]} size={26} /><h2>{WISH_LOOKS[k].to}</h2><div className="chips">{WISH_LOOKS[k].ideas.map(i => <button type="button" className="chip" key={i} onClick={() => onAdd(newWish(i, { kind: k }))}>{i}</button>)}</div></div>))}</section>
        : left ? <div className="cols next">
          <div className="stack">
            {dated.length > 0 && <section aria-label="With a date"><h2>With a date</h2><div className="timeline">{dated.map(g => <section key={g.name} aria-label={g.name} data-late={g.name === 'Late' || undefined}><h3>{g.name}</h3><div className="plan-list">{g.items.map(i => {
              const w = some.find(x => x.id === i.plan!.id)!;
              return <WishCard key={w.id} wish={w} item={i} now={now} google={google} onEdit={() => onEdit(w)} onStart={as => onStart(w, as)} notify={notify} />;
            })}</div></section>)}</div></section>}
            {started.length > 0 && <section aria-label="Started"><h2>Started</h2><div className="plan-list">{started.map(w => {
              const { id } = w.grew!, plan = data.occasions.find(o => o.id === id), habit = data.habits.find(h => h.id === id), goal = data.plan.goals.find(g => g.id === id), s = habit && streak(habit, data.log, now);
              return <StartedCard key={w.id} wish={w} now={now} plan={plan} plant={plants.find(p => p.id === id)} streak={s && s.run > 1 ? `${plural(s.run, s.unit)} in a row` : ''} notify={notify}
                onOpen={() => { if (goal) onEditGoal(goal); else if (habit) onEditHabit(habit); else if (plan) onEditPlan(plan); }} />;
            })}</div></section>}
          </div>
          <div className="stack">{later}{finished}</div>
        </div>
        : <div className="stack">{later}{finished}</div>}
    </Screen>
  );
}
