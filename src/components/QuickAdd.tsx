import { useId, useState, type FormEvent } from 'react';
import { plural } from '@/lib/constants';
import { format } from '@/lib/dates';
import { removeWish, saveWish } from '@/lib/use-tracker';
import { linesOf, newWishes, timelines } from '@/lib/wishes';
import type { Notify } from './App';
import { Icon } from './ui';

/** Write it down and press Enter. A date is never needed, and a whole list can be pasted at once. */
export function QuickAdd({ now, dated, onMore, notify }: { now: string; /** Also offers dates. */ dated?: boolean; /** Opens the dialog with the rest. */ onMore?: (name: string) => void; notify: Notify }) {
  const id = useId();
  const [name, setName] = useState('');
  const [date, setDate] = useState('');

  function add(text: string) {
    const made = newWishes(linesOf(text), date);
    if (!made.length) return;
    made.forEach(saveWish);
    notify(made.length === 1 ? `Added: ${made[0]!.name}` : `${plural(made.length, 'thing')} added`, () => made.forEach(w => removeWish(w.id)));
    setName('');
    setDate('');
  }
  const submit = (e: FormEvent) => { e.preventDefault(); add(name); };

  return (
    <form className="quick" onSubmit={submit}>
      <div className="quick-line">
        <input id={id} aria-label="Add something for later" maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="What do you want next?" autoComplete="off"
          onPaste={e => { const text = e.clipboardData.getData('text'); if (linesOf(text).length > 1) { e.preventDefault(); add(text); } }} />
        <button className="btn"><Icon d="M12 5v14M5 12h14" size={20} />Add</button>
      </div>
      {dated && <div className="picker" role="group" aria-label="By when"><span>By when?</span>
        {[{ name: 'Someday', date: '' }, ...timelines(now)].map(t => <button type="button" key={t.name} aria-pressed={date === t.date} onClick={() => setDate(t.date)}>{t.name}{t.date && <small>{format(t.date, { day: 'numeric', month: 'short' })}</small>}</button>)}
        {onMore && <button type="button" onClick={() => { onMore(name.trim()); setName(''); }}>More choices</button>}
      </div>}
    </form>
  );
}
