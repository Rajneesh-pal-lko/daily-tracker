import { useEffect, useRef, useState, type FormEvent } from 'react';
import { GREY, IDEAS, KIND_LABELS, MAX_COLORS, SWATCHES, plural } from '@/lib/constants';
import type { Habit, KeyColor, Kind } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';

/* The sheet stores the colour key as "Done = #6FAF8B = done | …", so those two signs cannot be in a label. */
const clean = (s: string) => s.replace(/[|=]/g, '/').trim();

type Row = KeyColor & { row: number };

export function HabitDialog({ habit, isNew, onClose, notify }: { habit: Habit; isNew: boolean; onClose: () => void; notify: Notify }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(habit);
  const [colors, setColors] = useState<Row[]>(() => habit.key.map((k, row) => ({ ...k, was: isNew ? undefined : k.label, row })));
  const [error, setError] = useState('');

  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);

  const field = (part: Partial<Habit>) => setDraft(d => ({ ...d, ...part }));
  const color = (row: number, part: Partial<KeyColor>) => setColors(cs => cs.map(c => (c.row === row ? { ...c, ...part } : c)));
  const addColor = () => setColors(cs => [...cs, { row: Math.max(...cs.map(c => c.row)) + 1, label: '', color: SWATCHES.find(s => !cs.some(c => c.color === s)) ?? GREY, kind: 'rest' }]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const key: KeyColor[] = colors.map(c => ({ label: clean(c.label), color: c.color.toUpperCase(), kind: c.kind, was: c.was }));
    const labels = key.map(k => k.label.toLowerCase());
    if (!draft.name.trim()) return setError('Give the habit a name.');
    if (labels.includes('')) return setError('Give every colour a meaning, or remove it.');
    if (new Set(labels).size < labels.length) return setError('Two colours have the same meaning. Make them different.');
    tracker.change({ t: 'habit', habit: { ...draft, name: draft.name.trim(), why: draft.why.trim(), reward: draft.reward.trim(), key } }, 50);
    onClose();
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
        <div><label htmlFor="goal">Goal</label><select id="goal" value={draft.goal} onChange={e => field({ goal: Number(e.target.value) })}>{[7, 6, 5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n === 7 ? 'Every day' : `${plural(n, 'day')} a week`}</option>)}</select></div>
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
