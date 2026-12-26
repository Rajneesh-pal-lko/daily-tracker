import { useEffect, useRef, useState, type FormEvent } from 'react';
import { GREY, IDEAS, KIND_LABELS, MAX_COLORS, SWATCHES, plural } from '@/lib/constants';
import { plantsOf, sizeOf } from '@/lib/garden';
import { duePerDay, type Goal } from '@/lib/plan';
import { SPECIES } from '@/lib/species';
import { missedColor } from '@/lib/stats';
import type { Habit, KeyColor, Kind } from '@/lib/types';
import { editGoal, saveExtras, tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { PlantPicker } from './PlantPicker';
import { Chip } from './ui';

/* The sheet stores the colour key as "Done = #6FAF8B = done | …", so those two signs cannot be in a label. */
const clean = (s: string) => s.replace(/[|=]/g, '/').trim();

type Row = KeyColor & { row: number };

/** Catches a year that is only half typed. */
const FIRST_START = '2010-01-01';

export function HabitDialog({ habit, isNew, habits, goals, onClose, onSaved, onNewGoal, notify }: {
  habit: Habit; isNew: boolean; habits: Habit[]; goals: Goal[]; onClose: () => void; onSaved?: () => void; /** To plant a goal for this habit right after. */ onNewGoal: (habit: string) => void; notify: Notify;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(habit);
  const [colors, setColors] = useState<Row[]>(() => habit.key.map((k, row) => ({ ...k, was: isNew ? undefined : k.label, row })));
  const before = goals.filter(g => g.habits.includes(habit.id)).map(g => g.id);
  const [waters, setWaters] = useState(before);
  const [newGoal, setNewGoal] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);

  const field = (part: Partial<Habit>) => setDraft(d => ({ ...d, ...part }));
  const color = (row: number, part: Partial<KeyColor>) => setColors(cs => cs.map(c => (c.row === row ? { ...c, ...part } : c)));
  const addColor = () => setColors(cs => [...cs, { row: Math.max(...cs.map(c => c.row)) + 1, label: '', color: SWATCHES.find(s => !cs.some(c => c.color === s)) ?? GREY, kind: 'rest' }]);

  /* Flowers for a daily habit, bushes for a weekly one and trees for a monthly one. */
  const size = sizeOf(draft), plant = draft.plant && SPECIES[draft.plant].size === size ? draft.plant : plantsOf([...habits.filter(h => h.id !== habit.id && !h.archived), draft]).get(habit.id)!;

  const often = draft.monthly ? 'month' : draft.goal === 7 ? 'day' : 'week';

  function submit(e: FormEvent) {
    e.preventDefault();
    const key: KeyColor[] = colors.map(c => ({ label: clean(c.label), color: c.color.toUpperCase(), kind: c.kind, was: c.was }));
    const labels = key.map(k => k.label.toLowerCase());
    if (!draft.name.trim()) return setError('Give the habit a name.');
    if (!(draft.start >= FIRST_START)) return setError('Choose the day it starts.');
    if (labels.includes('')) return setError('Give every colour a meaning, or remove it.');
    if (new Set(labels).size < labels.length) return setError('Two colours have the same meaning. Make them different.');
    const { monthly, plant: chosen, ...rest } = draft;
    /* The sheet only knows days per week, so a monthly habit gets the nearest number there. */
    const goal = monthly ? Math.max(1, Math.min(6, Math.round(duePerDay(draft, draft.start) * 7))) : draft.goal;
    tracker.change({ t: 'habit', habit: { ...rest, goal, name: draft.name.trim(), why: draft.why.trim(), reward: draft.reward.trim(), key } }, 50);
    if (monthly !== habit.monthly || chosen !== habit.plant) saveExtras(draft.id, { monthly, plant: chosen });
    for (const g of goals) {
      const linked = waters.includes(g.id);
      if (linked !== before.includes(g.id)) editGoal(g.id, x => ({ ...x, habits: [...x.habits.filter(id => id !== draft.id), ...(linked ? [draft.id] : [])] }));
    }
    onSaved?.();
    onClose();
    if (newGoal) onNewGoal(draft.id);
  }

  function archive() {
    tracker.change({ t: 'habit', habit: { ...habit, archived: true } }, 50);
    notify(`${habit.name} archived`, () => tracker.change({ t: 'habit', habit: { ...habit, archived: false } }, 50));
    onClose();
  }

  return (
    <dialog ref={ref} aria-labelledby="habit-title" onCancel={e => { e.preventDefault(); onClose(); }}>
      <form className="stack" onSubmit={submit}>
        <h2 id="habit-title">{isNew ? 'Add a habit' : 'Edit habit'}</h2>
        <div><label htmlFor="name">Track my</label><input id="name" maxLength={60} value={draft.name} onChange={e => field({ name: e.target.value })} placeholder="Gym" list="ideas" /><datalist id="ideas">{IDEAS.flatMap(g => g.ideas).map(i => <option key={i} value={i} />)}</datalist></div>
        <div><h3>How often</h3>
          <div className="chips" role="group" aria-label="How often">
            <Chip pressed={often === 'day'} onClick={() => field({ goal: 7, monthly: undefined })}>Daily</Chip>
            <Chip pressed={often === 'week'} onClick={() => field({ goal: 3, monthly: undefined })}>Weekly</Chip>
            <Chip pressed={often === 'month'} onClick={() => field({ goal: 1, monthly: 4 })}>Monthly</Chip>
          </div>
          {often === 'week' && <select aria-label="Days a week" value={draft.goal} onChange={e => field({ goal: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{plural(n, 'day')} a week</option>)}</select>}
          {often === 'month' && <select aria-label="Days a month" value={draft.monthly} onChange={e => field({ monthly: Number(e.target.value) })}>{Array.from({ length: 20 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{plural(n, 'day')} a month</option>)}</select>}</div>
        <div><label htmlFor="habit-start">Start date</label><input id="habit-start" type="date" min={FIRST_START} value={draft.start} onChange={e => field({ start: e.target.value })} />
          <p className="soft">{often === 'day' ? `From this day on, a day you leave empty turns into “${missedColor(colors).label || 'Not done'}” after 2 days. You can still change it later.` : `It counts from this day on. A ${often} below its number turns into “${missedColor(colors).label || 'Not done'}” after 2 days, so ${often === 'week' ? 'on Tuesday' : 'on the 2nd'}.`}</p></div>
        <div><h3>Goals it waters</h3><p className="soft">Each time you do it, these grow too. One habit can help more than one goal.</p>
          <div className="chips" role="group" aria-label="Goals it waters">
            {goals.map(g => <Chip key={g.id} pressed={waters.includes(g.id)} onClick={() => setWaters(w => (w.includes(g.id) ? w.filter(x => x !== g.id) : [...w, g.id]))}>{g.name}</Chip>)}
            <Chip pressed={newGoal} onClick={() => setNewGoal(!newGoal)}>+ A new goal</Chip>
          </div>{newGoal && <p className="soft">You can plant it right after saving this habit.</p>}</div>
        <div><h3>In the garden</h3><PlantPicker size={size} value={plant} onPick={p => field({ plant: p })} /></div>
        <div>
          <h3>Colour key</h3>
          <p className="soft">One tap on Today uses the first colour. Done fills the square, half fills half of it.</p>
          {colors.map((c, i) => (
            <div className="k" key={c.row}>
              <input type="color" aria-label={`Colour ${i + 1}`} value={c.color.toLowerCase()} onChange={e => color(c.row, { color: e.target.value })} />
              <input aria-label={`Meaning ${i + 1}`} maxLength={24} value={c.label} placeholder="Meaning" onChange={e => color(c.row, { label: e.target.value })} />
              <select aria-label={`How colour ${i + 1} counts`} value={c.kind} onChange={e => color(c.row, { kind: e.target.value as Kind })}>{Object.entries(KIND_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <button type="button" aria-label={`Remove ${c.label || `colour ${i + 1}`}`} disabled={colors.length < 2} onClick={() => setColors(cs => cs.filter(x => x.row !== c.row))}>×</button>
            </div>
          ))}
          {colors.length < MAX_COLORS && <button type="button" className="link" onClick={addColor}>Add a colour</button>}
        </div>
        <div><label htmlFor="why">Why I&apos;m doing this</label><input id="why" maxLength={200} value={draft.why} onChange={e => field({ why: e.target.value })} /></div>
        <div><label htmlFor="reward">My reward</label><input id="reward" maxLength={200} value={draft.reward} onChange={e => field({ reward: e.target.value })} /></div>
        <p className="err" role="alert">{error}</p>
        <div className="head">
          <div className="chips"><button className="btn">Save habit</button><button type="button" className="btn alt" onClick={onClose}>Cancel</button></div>
          {!isNew && <button type="button" className="link" onClick={archive}>Archive</button>}
        </div>
      </form>
    </dialog>
  );
}
