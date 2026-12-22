import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDays } from '@/lib/dates';
import { KINDS, REMINDERS, type Kind, type Occasion, type Reminder } from '@/lib/occasions';
import { removeOccasion, saveOccasion } from '@/lib/use-tracker';
import type { Notify } from './App';
import { LOOKS } from './PlanCard';
import { Chip, Icon } from './ui';

const HINTS: Record<Kind, { name: string; place: string; todo: string[]; remind: Reminder[] }> = {
  trip: { name: 'Trip to Goa', place: 'Goa', todo: ['Book travel', 'Book a stay', 'Pack bags', 'ID and tickets'], remind: ['eve', 'week'] },
  function: { name: 'Wedding of Rohan and Meera', place: 'Where it is', todo: ['Choose clothes', 'Buy a gift', 'Arrange travel'], remind: ['eve', 'hour'] },
  birthday: { name: 'Asha’s birthday', place: 'Where you celebrate', todo: ['Buy a gift', 'Order a cake', 'Call'], remind: ['eve', 'three'] },
  task: { name: 'Renew the car insurance', place: 'Where it is', todo: [], remind: ['eve'] },
  other: { name: 'School reopens', place: 'Where it is', todo: [], remind: ['eve'] },
};
/** What a new plan of this kind starts with. */
export const startWith = (kind: Kind): Pick<Occasion, 'kind' | 'yearly' | 'remind'> => ({ kind, yearly: kind === 'birthday', remind: HINTS[kind].remind });

export function OccasionDialog({ plan, isNew, auto, onClose, notify }: { plan: Occasion; isNew: boolean; /** The script puts it in Google Calendar. */ auto: boolean; onClose: () => void; notify: Notify }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(plan);
  const [error, setError] = useState('');
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);

  const field = (part: Partial<Occasion>) => setDraft(d => ({ ...d, ...part }));
  const { kind, todo, yearly } = draft, hints = HINTS[kind], long = !yearly && kind !== 'task' && kind !== 'birthday';
  const setKind = (k: Kind) => field({ kind: k, ...(isNew ? startWith(k) : k === 'trip' ? { yearly: false } : {}) });
  /* A trip keeps its length when it moves. */
  function setStart(start: string) {
    const length = draft.start && draft.end ? Math.round((Date.parse(draft.end) - Date.parse(draft.start)) / 864e5) : 0;
    field({ start, end: start ? addDays(start, Math.max(0, length)) : start });
  }
  const setTodo = (i: number, text: string) => field({ todo: todo.map((t, j) => (i === j ? { ...t, text } : t)) });

  function submit(e: FormEvent) {
    e.preventDefault();
    const name = draft.name.trim();
    if (!name) return setError('Give it a name.');
    if (!draft.start) return setError('Choose a date.');
    if (long && draft.end < draft.start) return setError('The last day has to be on or after the first day.');
    const saved: Occasion = { ...draft, name, end: long ? draft.end || draft.start : draft.start, place: draft.place.trim(), note: draft.note.trim(), todo: todo.map(t => ({ ...t, text: t.text.trim() })).filter(t => t.text) };
    if (kind !== 'task') delete saved.done;
    saveOccasion(saved);
    onClose();
  }
  function remove() {
    removeOccasion(plan.id);
    notify(`${plan.name} removed`, () => saveOccasion(plan));
    onClose();
  }

  return (
    <dialog ref={ref} aria-labelledby="plan-title" onCancel={e => { e.preventDefault(); onClose(); }}>
      <form className="stack" onSubmit={submit} noValidate>
        <h2 id="plan-title">{isNew ? 'Add a plan' : 'Edit plan'}</h2>
        <div className="chips kinds" role="group" aria-label="Kind of plan">{KINDS.map(k => <Chip key={k} pressed={kind === k} onClick={() => setKind(k)}><Icon d={LOOKS[k].icon} size={18} />{LOOKS[k].name}</Chip>)}</div>
        <div><label htmlFor="plan-name">{kind === 'task' ? 'What do you have to do?' : 'What is it?'}</label><input id="plan-name" maxLength={100} value={draft.name} onChange={e => field({ name: e.target.value })} placeholder={hints.name} /></div>
        <div><div className="pair">
          <div><label htmlFor="plan-start">{long ? 'First day' : 'Date'}</label><input id="plan-start" type="date" value={draft.start} onChange={e => setStart(e.target.value)} /></div>
          {long && <div><label htmlFor="plan-end">Last day</label><input id="plan-end" type="date" min={draft.start} value={draft.end} onChange={e => field({ end: e.target.value })} /></div>}</div>
          <div className="pair time-place"><div><label htmlFor="plan-time">Time</label><input id="plan-time" type="time" value={draft.time} onChange={e => field({ time: e.target.value })} /></div>
            <div><label htmlFor="plan-place">Place</label><input id="plan-place" maxLength={200} value={draft.place} onChange={e => field({ place: e.target.value })} placeholder={hints.place} /></div></div>
          {kind !== 'trip' && <label className="tick"><input type="checkbox" checked={yearly} onChange={e => field({ yearly: e.target.checked, end: draft.start })} /><span>Every year</span></label>}</div>
        <div><h3>To do before</h3>
          {todo.map((t, i) => <div className="task" key={i}><input aria-label={`To do ${i + 1}`} maxLength={120} value={t.text} onChange={e => setTodo(i, e.target.value)} /><button type="button" aria-label={`Remove to do ${i + 1}`} onClick={() => field({ todo: todo.filter((_, j) => j !== i) })}>×</button></div>)}
          <div className="chips">{hints.todo.filter(h => !todo.some(t => t.text === h)).map(h => <Chip key={h} pressed={false} onClick={() => field({ todo: [...todo.filter(t => t.text), { text: h }] })}>+ {h}</Chip>)}
            {todo.length < 30 && <button type="button" className="chip" onClick={() => field({ todo: [...todo, { text: '' }] })}>+ My own</button>}</div></div>
        <div><h3>Remind me</h3>{auto ? <><p className="soft">Google Calendar does this, on your phone too.</p>
          <div className="chips" role="group" aria-label="Remind me">{(Object.keys(REMINDERS) as Reminder[]).filter(r => r !== 'hour' || (draft.time && draft.start === draft.end)).map(r => <Chip key={r} pressed={draft.remind.includes(r)} onClick={() => field({ remind: draft.remind.includes(r) ? draft.remind.filter(x => x !== r) : [...draft.remind, r] })}>{REMINDERS[r]}</Chip>)}</div></>
          : <p className="soft">After saving, press “Add to Google Calendar” on the plan. Google then reminds you the way it does for your other events.</p>}</div>
        <div><label htmlFor="plan-note">Note</label><textarea id="plan-note" maxLength={2000} value={draft.note} onChange={e => field({ note: e.target.value })} placeholder="Booking number, who comes along, what to bring" /></div>
        <p className="err" role="alert">{error}</p>
        <div className="head"><div className="chips"><button className="btn">Save plan</button><button type="button" className="btn alt" onClick={onClose}>Cancel</button></div>
          {!isNew && <button type="button" className="link" onClick={remove}>Remove</button>}</div>
      </form>
    </dialog>
  );
}
