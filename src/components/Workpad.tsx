import { createContext, useContext, useEffect, useRef } from 'react';
import { MOST_IN_PAD, PROMPTS, withPrompt } from '@/lib/pads';
import { savePad } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Linked } from './PlanCard';
import { Chip, Icon } from './ui';

/** What was written about something, and how to open it. Cards are in many places, so it does not go through all of them. */
export const Pads = createContext<{ textOf: (id: string) => string; open: (id: string, name: string) => void }>({ textOf: () => '', open: () => {} });

/** The first lines, on the card. */
export function PadText({ id }: { id: string }) {
  const written = useContext(Pads).textOf(id).trim();
  return written && <p className="pad-text"><Linked text={written} /></p>;
}
export function PadButton({ id, name }: { id: string; name: string }) {
  const { open } = useContext(Pads);
  return <button type="button" className="link pad-button" aria-label={`Workpad for ${name}`} onClick={() => open(id, name)}><Icon d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5" size={18} />Workpad</button>;
}

/** A page to write on. Every letter is kept at once, so there is nothing to save. */
export function Workpad({ id, name, text, onClose, notify }: { id: string; name: string; text: string; onClose: () => void; notify: Notify }) {
  const ref = useRef<HTMLDialogElement>(null), area = useRef<HTMLTextAreaElement>(null), before = useRef(text);
  useEffect(() => {
    const d = ref.current, a = area.current;
    d?.showModal();
    a?.focus();
    a?.setSelectionRange(a.value.length, a.value.length);
    return () => d?.close();
  }, []);

  function close() {
    const old = before.current;
    if (text !== old) notify('Workpad kept', () => savePad(id, old));
    onClose();
  }
  function add(prompt: string) {
    savePad(id, withPrompt(text, prompt));
    /* Once the new heading is there, writing goes on under it. */
    requestAnimationFrame(() => { const a = area.current; a?.focus(); a?.setSelectionRange(a.value.length, a.value.length); if (a) a.scrollTop = a.scrollHeight; });
  }

  return (
    <dialog ref={ref} className="workpad" aria-labelledby="pad-title" onCancel={e => { e.preventDefault(); close(); }}>
      <div className="pad-head"><div><h2 id="pad-title">{name}</h2><p>Your strategy, your plan, anything on your mind.</p></div>
        <button type="button" className="btn" onClick={close}>Done</button></div>
      <div className="chips" role="group" aria-label="Add a heading">{PROMPTS.filter(p => !text.includes(`${p}:`)).map(p => <Chip key={p} pressed={false} onClick={() => add(p)}>+ {p}</Chip>)}</div>
      <textarea ref={area} aria-label="Workpad" maxLength={MOST_IN_PAD} value={text} onChange={e => savePad(id, e.target.value)} placeholder="How will you get there? Write as much as you like." />
      <p className="soft">{text.length > MOST_IN_PAD * 0.9 ? `${(MOST_IN_PAD - text.length).toLocaleString('en')} letters left.` : 'Kept as you write.'}</p>
    </dialog>
  );
}
