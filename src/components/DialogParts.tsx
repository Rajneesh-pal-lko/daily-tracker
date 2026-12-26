import type { ReactNode } from 'react';
import { REMINDERS, type Reminder, type Todo } from '@/lib/occasions';
import { Chip } from './ui';

const MOST_TODOS = 30;

/** Lines to write in, with some to pick from. */
export function TodoFields({ todo, hints = [], add, onChange }: { todo: Todo[]; hints?: string[]; /** The words on the button. */ add: string; onChange: (todo: Todo[]) => void }) {
  return (
    <>
      {todo.map((t, i) => <div className="task" key={i}><input aria-label={`To do ${i + 1}`} maxLength={120} value={t.text} onChange={e => onChange(todo.map((x, j) => (i === j ? { ...x, text: e.target.value } : x)))} /><button type="button" aria-label={`Remove to do ${i + 1}`} onClick={() => onChange(todo.filter((_, j) => j !== i))}>×</button></div>)}
      <div className="chips">{hints.filter(h => !todo.some(t => t.text === h)).map(h => <Chip key={h} pressed={false} onClick={() => onChange([...todo.filter(t => t.text), { text: h }])}>+ {h}</Chip>)}
        {todo.length < MOST_TODOS && <button type="button" className="chip" onClick={() => onChange([...todo, { text: '' }])}>+ {add}</button>}</div>
    </>
  );
}
/** Without the empty lines. */
export const filled = (todo: Todo[]): Todo[] => todo.map(t => ({ ...t, text: t.text.trim() })).filter(t => t.text);

export function RemindMe({ auto, timed, remind, what, onChange }: { /** The script puts it in Google Calendar. */ auto: boolean; /** It has a time of day. */ timed: boolean; remind: Reminder[]; what: string; onChange: (r: Reminder[]) => void }): ReactNode {
  return (
    <div><h3>Remind me</h3>{auto ? <><p className="soft">Google Calendar does this, on your phone too.</p>
      <div className="chips" role="group" aria-label="Remind me">{(Object.keys(REMINDERS) as Reminder[]).filter(r => r !== 'hour' || timed).map(r => <Chip key={r} pressed={remind.includes(r)} onClick={() => onChange(remind.includes(r) ? remind.filter(x => x !== r) : [...remind, r])}>{REMINDERS[r]}</Chip>)}</div></>
      : <p className="soft">After saving, press “Add to Google Calendar” on {what}. Google then reminds you the way it does for your other events.</p>}</div>
  );
}
