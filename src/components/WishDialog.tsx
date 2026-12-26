import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDays, format } from '@/lib/dates';
import { removeWish, saveWish } from '@/lib/use-tracker';
import { MOST_LETTERS, WISH_KINDS, guessKind, timelines, type Wish } from '@/lib/wishes';
import type { Notify } from './App';
import { RemindMe, TodoFields, filled } from './DialogParts';
import { WISH_LOOKS } from './WishCard';
import { Chip, Icon } from './ui';

export function WishDialog({ wish, isNew, now, auto, onClose, notify }: { wish: Wish; isNew: boolean; now: string; /** The script puts it in Google Calendar. */ auto: boolean; onClose: () => void; notify: Notify }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(wish);
  const [chosen, setChosen] = useState(!isNew); // until a kind is chosen, it follows the words
  const choices = [{ name: 'Someday', date: '' }, ...timelines(now)];
  const [own, setOwn] = useState(wish.exact || !choices.some(c => c.date === wish.date));
  const [error, setError] = useState('');
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);

  const field = (part: Partial<Wish>) => setDraft(d => ({ ...d, ...part }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const name = draft.name.trim();
    if (!name) return setError('Write down what it is.');
    if (own && !draft.date) return setError('Choose a date, or pick Someday.');
    saveWish({ ...draft, name, note: draft.note.trim(), time: draft.exact ? draft.time : '', todo: filled(draft.todo) });
    onClose();
  }
  function remove() {
    removeWish(wish.id);
    notify(`${wish.name} removed`, () => saveWish(wish));
    onClose();
  }

  return (
    <dialog ref={ref} aria-labelledby="wish-title" onCancel={e => { e.preventDefault(); onClose(); }}>
      <form className="stack" onSubmit={submit} noValidate>
        <h2 id="wish-title">{isNew ? 'Add something for later' : 'Edit'}</h2>
        <div><label htmlFor="wish-name">What is it?</label><input id="wish-name" maxLength={MOST_LETTERS} value={draft.name} onChange={e => field({ name: e.target.value, ...(chosen ? {} : { kind: guessKind(e.target.value) }) })} placeholder={WISH_LOOKS[draft.kind].ideas[0]} />
          <div className="chips kinds" role="group" aria-label="Kind">{WISH_KINDS.map(k => <Chip key={k} pressed={draft.kind === k} onClick={() => { setChosen(true); field({ kind: k }); }}><Icon d={WISH_LOOKS[k].icon} size={18} />{WISH_LOOKS[k].name}</Chip>)}</div></div>
        <div><h3>By when</h3>
          <div className="chips" role="group" aria-label="By when">
            {choices.map(c => <Chip key={c.name} pressed={!own && draft.date === c.date} onClick={() => { setOwn(false); field({ date: c.date, exact: false }); }}>{c.name}{c.date && <small>{format(c.date, { day: 'numeric', month: 'short' })}</small>}</Chip>)}
            <Chip pressed={own} onClick={() => { setOwn(true); field({ date: draft.date || addDays(now, 7) }); }}>My own date</Chip>
          </div>
          {own && <>
            <div className="chips" role="group" aria-label="Before or on that day"><Chip pressed={!draft.exact} onClick={() => field({ exact: false })}>Finish it by</Chip><Chip pressed={draft.exact} onClick={() => field({ exact: true })}>Do it on</Chip></div>
            <div className="pair"><div><label htmlFor="wish-date">{draft.exact ? 'Day' : 'Last day'}</label><input id="wish-date" type="date" value={draft.date} onChange={e => field({ date: e.target.value })} /></div>
              {draft.exact && <div><label htmlFor="wish-time">Time</label><input id="wish-time" type="time" value={draft.time} onChange={e => field({ time: e.target.value })} /></div>}</div></>}</div>
        <div><h3>Small steps</h3><p className="soft">Leave this for later if you like. A first small step makes it easier to begin.</p><TodoFields todo={draft.todo} add="Add a step" onChange={todo => field({ todo })} /></div>
        {draft.date && <RemindMe auto={auto} timed={draft.exact && !!draft.time} remind={draft.remind} what="it" onChange={remind => field({ remind })} />}
        <div><label htmlFor="wish-note">Note</label><textarea id="wish-note" maxLength={2000} value={draft.note} onChange={e => field({ note: e.target.value })} placeholder="Links, ideas, why you want it" /></div>
        <p className="err" role="alert">{error}</p>
        <div className="head"><div className="chips"><button className="btn">Save</button><button type="button" className="btn alt" onClick={onClose}>Cancel</button></div>
          {!isNew && <button type="button" className="link" onClick={remove}>Remove</button>}</div>
      </form>
    </dialog>
  );
}
