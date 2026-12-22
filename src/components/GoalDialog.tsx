import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDays } from '@/lib/dates';
import { PLANTS, type Goal, type Step } from '@/lib/plan';
import type { Habit } from '@/lib/types';
import { changePlan } from '@/lib/use-tracker';
import type { Notify } from './App';
import { PLANT_NAMES, PlantArt } from './PlantArt';
import { Chip } from './ui';

const LENGTHS = [{ name: '30 days', days: 30 }, { name: '66 days', days: 66 }, { name: '100 days', days: 100 }, { name: '1 year', days: 365 }];

export function GoalDialog({ goal, isNew, habits, onClose, onAddHabit, notify }: {
  goal: Goal; isNew: boolean; habits: Habit[]; onClose: () => void; onAddHabit: () => void; notify: Notify;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(goal);
  const [error, setError] = useState('');
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);

  const field = (part: Partial<Goal>) => setDraft(d => ({ ...d, ...part }));
  const step = (i: number, part: Partial<Step>) => field({ steps: draft.steps.map((s, j) => (i === j ? { ...s, ...part } : s)) });
  const toggle = (id: string) => field({ habits: draft.habits.includes(id) ? draft.habits.filter(h => h !== id) : [...draft.habits, id] });

  function submit(e: FormEvent) {
    e.preventDefault();
    const steps = draft.steps.map(s => ({ ...s, text: s.text.trim() })).filter(s => s.text);
    if (!draft.name.trim()) return setError('Say what you want to achieve.');
    if (!draft.start || !draft.end || draft.end <= draft.start) return setError('The finish date has to be after the start date.');
    if (!draft.habits.length && !steps.length) return setError('Choose at least one habit, or add a task. That is what waters the plant.');
    const saved = { ...draft, name: draft.name.trim(), reward: draft.reward.trim(), steps };
    changePlan(p => ({ ...p, goals: p.goals.some(g => g.id === saved.id) ? p.goals.map(g => (g.id === saved.id ? saved : g)) : [...p.goals, saved] }));
    onClose();
  }

  function remove() {
    changePlan(p => ({ ...p, goals: p.goals.filter(g => g.id !== goal.id) }));
    notify(`${goal.name} removed`, () => changePlan(p => ({ ...p, goals: [...p.goals, goal] })));
    onClose();
  }

  return (
    <dialog ref={ref} aria-labelledby="goal-title" onCancel={e => { e.preventDefault(); onClose(); }}>
      <form className="stack" onSubmit={submit} noValidate>
        <h2 id="goal-title">{isNew ? 'Plant a goal' : 'Edit goal'}</h2>
        <div><label htmlFor="goal-name">I want to</label><input id="goal-name" maxLength={80} value={draft.name} onChange={e => field({ name: e.target.value })} placeholder="Run 10 km without stopping" /></div>
        <div><h3>Habits that water it</h3><p className="soft">Each day you do one of these, the plant gets water.</p>
          <div className="chips" role="group" aria-label="Habits that water it">
            {habits.map(h => <Chip key={h.id} pressed={draft.habits.includes(h.id)} onClick={() => toggle(h.id)}>{h.name}</Chip>)}
            {!habits.length && <button type="button" className="btn alt" onClick={onAddHabit}>Add a habit first</button>}
          </div></div>
        <div><h3>One-time tasks</h3><p className="soft">Things to do once, like buying shoes. Each gives a big watering.</p>
          {draft.steps.map((s, i) => <div className="task" key={i}><input aria-label={`Task ${i + 1}`} maxLength={120} value={s.text} onChange={e => step(i, { text: e.target.value })} /><button type="button" aria-label={`Remove task ${i + 1}`} onClick={() => field({ steps: draft.steps.filter((_, j) => j !== i) })}>×</button></div>)}
          {draft.steps.length < 12 && <button type="button" className="link" onClick={() => field({ steps: [...draft.steps, { text: '' }] })}>Add a task</button>}</div>
        <div><h3>How long</h3><p className="soft">One day off a week is already part of the plan.</p>
          <div className="chips" role="group" aria-label="How long">{LENGTHS.map(l => <Chip key={l.days} pressed={!!draft.start && draft.end === addDays(draft.start, l.days - 1)} onClick={() => field({ end: addDays(draft.start, l.days - 1) })}>{l.name}</Chip>)}</div>
          <div className="pair"><div><label htmlFor="goal-start">Start</label><input id="goal-start" type="date" value={draft.start} onChange={e => field({ start: e.target.value })} /></div>
            <div><label htmlFor="goal-end">Finish</label><input id="goal-end" type="date" value={draft.end} onChange={e => field({ end: e.target.value })} /></div></div></div>
        <div><h3>Plant</h3><div className="plant-choice" role="group" aria-label="Plant">{PLANTS.map(p => <button type="button" key={p} aria-pressed={draft.plant === p} onClick={() => field({ plant: p })}><PlantArt plant={p} grown={1} size={72} />{PLANT_NAMES[p]}</button>)}</div></div>
        <div><label htmlFor="goal-reward">When it is fully grown, I get</label><input id="goal-reward" maxLength={200} value={draft.reward} onChange={e => field({ reward: e.target.value })} placeholder="A weekend trip" /></div>
        <p className="err" role="alert">{error}</p>
        <div className="head"><div className="chips"><button className="btn">{isNew ? 'Plant it' : 'Save goal'}</button><button type="button" className="btn alt" onClick={onClose}>Cancel</button></div>
          {!isNew && <button type="button" className="link" onClick={remove}>Remove</button>}</div>
      </form>
    </dialog>
  );
}
