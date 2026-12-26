import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDays } from '@/lib/dates';
import { PERIODS, type Goal, type Period, type Step } from '@/lib/plan';
import { EVERY, PERIOD_NAMES, SIZE_OF, choices, firstChoice, when } from '@/lib/rounds';
import type { Plant, Size } from '@/lib/species';
import type { Habit } from '@/lib/types';
import { removeGoal, saveGoal } from '@/lib/use-tracker';
import type { Notify } from './App';
import { PlantPicker } from './PlantPicker';
import { Chip } from './ui';

const LENGTHS = [{ name: '30 days', days: 30 }, { name: '66 days', days: 66 }, { name: '100 days', days: 100 }, { name: '1 year', days: 365 }];
const EXAMPLES: Record<Period, string> = { day: 'Finish one important task', week: 'Exercise three times', month: 'Read two books', year: 'Run a half marathon', own: 'Run 10 km without stopping' };

export function GoalDialog({ goal, isNew, now, habits, freshPlant, onClose, onSaved, onAddHabit, notify }: {
  goal: Goal; isNew: boolean; now: string; habits: Habit[]; freshPlant: (size: Size) => Plant; onClose: () => void; onSaved?: () => void; onAddHabit: () => void; notify: Notify;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(goal);
  const [error, setError] = useState('');
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);

  const field = (part: Partial<Goal>) => setDraft(d => ({ ...d, ...part }));
  const { period } = draft, size = period === 'own' ? undefined : SIZE_OF[period];
  const running = !isNew && period === goal.period && goal.start < now;
  function setPeriod(p: Period) {
    if (p === draft.period) return;
    if (p === goal.period) return field({ period: p, repeat: goal.repeat, start: goal.start, end: goal.end, plant: goal.plant });
    if (p === 'own') return field({ period: p, repeat: false, start: now, end: addDays(now, 65) });
    field({ period: p, repeat: p === 'day' || p === 'week', ...firstChoice(p, now), plant: freshPlant(SIZE_OF[p]) });
  }
  const step = (i: number, part: Partial<Step>) => field({ steps: draft.steps.map((s, j) => (i === j ? { ...s, ...part } : s)) });
  const toggle = (id: string) => field({ habits: draft.habits.includes(id) ? draft.habits.filter(h => h !== id) : [...draft.habits, id] });

  function submit(e: FormEvent) {
    e.preventDefault();
    const steps = draft.steps.map(s => ({ ...s, text: s.text.trim() })).filter(s => s.text);
    if (!draft.name.trim()) return setError('Say what you want to achieve.');
    if (!draft.start || !draft.end || (period === 'own' && draft.end <= draft.start)) return setError('The finish date has to be after the start date.');
    /* With nothing else to water it, the goal itself is the one thing to tick off. */
    if (!draft.habits.length && !steps.length) steps.push({ text: draft.name.trim() });
    const saved = { ...draft, name: draft.name.trim(), reward: draft.reward.trim(), steps };
    saveGoal(saved);
    onSaved?.();
    onClose();
  }

  function remove() {
    removeGoal(goal.id);
    notify(`${goal.name} removed`, () => saveGoal(goal));
    onClose();
  }

  return (
    <dialog ref={ref} aria-labelledby="goal-title" onCancel={e => { e.preventDefault(); onClose(); }}>
      <form className="stack" onSubmit={submit} noValidate>
        <h2 id="goal-title">{isNew ? 'Plant a goal' : 'Edit goal'}</h2>
        <div><h3>What kind of goal</h3>
          <div className="chips" role="group" aria-label="What kind of goal">{PERIODS.map(p => <Chip key={p} pressed={draft.period === p} onClick={() => setPeriod(p)}>{PERIOD_NAMES[p]}</Chip>)}</div>
          {period !== 'own' && (running ? <p className="soft">{when(goal, now)}</p>
            : <div className="chips" role="group" aria-label="When">{choices(period, now).map(c => <Chip key={c.start} pressed={draft.start === c.start && draft.end === c.end} onClick={() => field({ start: c.start, end: c.end })}>{c.name}</Chip>)}</div>)}
          {period !== 'own' && <label className="tick"><input type="checkbox" checked={draft.repeat} onChange={e => field({ repeat: e.target.checked })} /><span>Start it again {EVERY[period]}</span></label>}
          {period === 'own' && <>
            <div className="chips" role="group" aria-label="How long">{LENGTHS.map(l => <Chip key={l.days} pressed={!!draft.start && draft.end === addDays(draft.start, l.days - 1)} onClick={() => field({ end: addDays(draft.start, l.days - 1) })}>{l.name}</Chip>)}</div>
            <div className="pair"><div><label htmlFor="goal-start">Start</label><input id="goal-start" type="date" value={draft.start} onChange={e => field({ start: e.target.value })} /></div>
              <div><label htmlFor="goal-end">Finish</label><input id="goal-end" type="date" value={draft.end} onChange={e => field({ end: e.target.value })} /></div></div></>}</div>
        <div><label htmlFor="goal-name">I want to</label><input id="goal-name" maxLength={80} value={draft.name} onChange={e => field({ name: e.target.value })} placeholder={EXAMPLES[period]} /></div>
        <div><h3>Habits that water it</h3><p className="soft">Each day you do one of these, the plant gets water.</p>
          <div className="chips" role="group" aria-label="Habits that water it">
            {habits.map(h => <Chip key={h.id} pressed={draft.habits.includes(h.id)} onClick={() => toggle(h.id)}>{h.name}</Chip>)}
            {!habits.length && <button type="button" className="btn alt" onClick={onAddHabit}>Add a habit first</button>}
          </div></div>
        <div><h3>One-time tasks</h3><p className="soft">Things to tick off, like buying shoes. Leave both empty and you just tick the goal itself.</p>
          {draft.steps.map((s, i) => <div className="task" key={i}><input aria-label={`Task ${i + 1}`} maxLength={120} value={s.text} onChange={e => step(i, { text: e.target.value })} /><button type="button" aria-label={`Remove task ${i + 1}`} onClick={() => field({ steps: draft.steps.filter((_, j) => j !== i) })}>×</button></div>)}
          {draft.steps.length < 12 && <button type="button" className="link" onClick={() => field({ steps: [...draft.steps, { text: '' }] })}>Add a task</button>}</div>
        <div><h3>In the garden</h3><PlantPicker size={size} value={draft.plant} onPick={plant => field({ plant })} /></div>
        <div><label htmlFor="goal-reward">When I reach it, I get</label><input id="goal-reward" maxLength={200} value={draft.reward} onChange={e => field({ reward: e.target.value })} placeholder="A weekend trip" /></div>
        <p className="err" role="alert">{error}</p>
        <div className="head"><div className="chips"><button className="btn">{isNew ? 'Plant it' : 'Save goal'}</button><button type="button" className="btn alt" onClick={onClose}>Cancel</button></div>
          {!isNew && <button type="button" className="link" onClick={remove}>Remove</button>}</div>
      </form>
    </dialog>
  );
}
