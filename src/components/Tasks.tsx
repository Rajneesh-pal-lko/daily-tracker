import { useId, useState, type FormEvent } from 'react';
import type { Item } from '@/lib/agenda';
import { plural } from '@/lib/constants';
import { addDays, format } from '@/lib/dates';
import { dates, isDone, isTicked, newTasks, stageOf, tickOccasion, tickTodo, timeLeft, clock, type Occasion } from '@/lib/occasions';
import { removeOccasion, saveOccasion } from '@/lib/use-tracker';
import { MOST_LETTERS, linesOf } from '@/lib/wishes';
import type { Notify } from './App';
import { whenOf } from './PlanCard';
import { Icon } from './ui';

/** Tasks for the next days to show at most. */
const MOST_NEXT = 5;

/** What has to be done on one day, to tick off, with a line to add more for that day or any other. */
export function Tasks({ items, later, date, now, onEdit, onMore, onAll, notify }: {
  items: Item[]; /** On the days after today. */ later: Item[]; date: string; now: string; onEdit: (o: Occasion) => void; /** Opens the dialog with the rest. */ onMore: (name: string, date: string) => void; onAll: () => void; notify: Notify;
}) {
  const left = items.filter(i => !isDone(i.plan!, now)).length, day = date === now ? 'today' : 'this day';
  const row = (i: Item, dated = false) => <Task key={i.key} item={i} dated={dated} now={now} onEdit={() => onEdit(i.plan!)} />;
  return (
    <section className="card tasks" aria-label="Tasks">
      <div className="head"><h2>{date === now ? 'Tasks for today' : 'Tasks for this day'}</h2><span className="soft">{!items.length ? `Nothing for ${day} yet` : left ? `${left} to do` : 'All done'}</span></div>
      {items.length > 0 && <div className="task-list">{items.map(i => row(i))}</div>}
      <AddTask key={date} date={date} now={now} onMore={onMore} notify={notify} />
      {later.length > 0 && <div className="task-next"><h3>Next days</h3><div className="task-list">{later.slice(0, MOST_NEXT).map(i => row(i, true))}</div>
        {later.length > MOST_NEXT && <button type="button" className="link" onClick={onAll}>See all {later.length}</button>}</div>}
    </section>
  );
}

function Task({ item, dated, now, onEdit }: { item: Item; dated: boolean; now: string; onEdit: () => void }) {
  const o = item.plan!, done = isDone(o, now), late = !done && stageOf(o, now) === 'late';
  const about = dated ? whenOf(item, now) : [item.time && clock(item.time), o.by && !late && !done && timeLeft(o, item, now), o.place].filter(Boolean).join(' · ');
  return (
    <article className={done ? 'task-row finished' : 'task-row'} aria-label={o.name}>
      <label><input type="checkbox" checked={done} aria-label={`${o.name} is done`} onChange={() => saveOccasion(tickOccasion(o, now))} />
        <span><b>{o.name}</b>{about && <small>{about}</small>}</span></label>
      {late && <span className="pill" data-stage="late">{timeLeft(o, item, now)}</span>}{done && <span className="pill">Done</span>}
      <button type="button" className="link" aria-label={`Edit ${o.name}`} onClick={onEdit}>Edit</button>
      {o.todo.length > 0 && !done && <div className="steps">{o.todo.map((t, i) => <label key={i}><input type="checkbox" checked={isTicked(o, t, now)} onChange={() => saveOccasion(tickTodo(o, i, now))} /><span>{t.text}</span></label>)}</div>}
    </article>
  );
}

/** Write it down and press Enter. The day stays chosen, so more can be added for the same one. */
function AddTask({ date, now, onMore, notify }: { date: string; now: string; onMore: (name: string, date: string) => void; notify: Notify }) {
  const id = useId();
  const [name, setName] = useState('');
  const [day, setDay] = useState(date);
  const [own, setOwn] = useState(false);
  const [error, setError] = useState('');
  const days = [...(date < now ? [{ name: 'This day', date }] : []), { name: 'Today', date: now }, { name: 'Tomorrow', date: addDays(now, 1) }];

  function add(text: string) {
    const lines = linesOf(text);
    if (!lines.length) return;
    if (!day) return setError('Choose a day first.');
    const made = newTasks(lines, day, now), when = day === now ? 'today' : dates({ start: day, end: day }, now);
    made.forEach(t => saveOccasion(t));
    notify(`${made.length === 1 ? 'Task' : plural(made.length, 'task')} added for ${when}`, () => made.forEach(t => removeOccasion(t.id)));
    setName('');
    setError('');
  }
  const submit = (e: FormEvent) => { e.preventDefault(); add(name); };

  return (
    <form className="quick" onSubmit={submit} noValidate>
      <div className="quick-line">
        <input id={id} aria-label="Add a task" maxLength={MOST_LETTERS} value={name} onChange={e => setName(e.target.value)} placeholder="What has to be done?" autoComplete="off"
          onPaste={e => { const text = e.clipboardData.getData('text'); if (linesOf(text).length > 1) { e.preventDefault(); add(text); } }} />
        <button className="btn"><Icon d="M12 5v14M5 12h14" size={20} />Add</button>
      </div>
      <div className="chips" role="group" aria-label="Day of the task">
        {days.map(d => <button type="button" className="chip" key={d.name} aria-pressed={!own && day === d.date} onClick={() => { setOwn(false); setDay(d.date); setError(''); }}>{d.name}<small>{format(d.date, { day: 'numeric', month: 'short' })}</small></button>)}
        <button type="button" className="chip" aria-pressed={own} onClick={() => { setOwn(true); if (!own) setDay(addDays(now, 2)); }}>Another day</button>
        {own && <input type="date" aria-label="Which day" value={day} onChange={e => { setDay(e.target.value); setError(''); }} />}
        <button type="button" className="link" onClick={() => { onMore(name.trim(), day || now); setName(''); }}>Time, place and steps</button>
      </div>
      <p className="err" role="alert">{error}</p>
    </form>
  );
}
