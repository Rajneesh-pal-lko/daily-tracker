import { plural } from '@/lib/constants';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import { Hero, Screen } from './ui';

export function Habits({ data, onAdd, onEdit, onLeave }: {
  data: TrackerData; onAdd: () => void; onEdit: (h: Habit) => void; onLeave?: () => void;
}) {
  const active = data.habits.filter(h => !h.archived), archived = data.habits.filter(h => h.archived);

  function move(i: number, by: number) {
    const ids = active.map(h => h.id), a = ids[i], b = ids[i + by];
    if (!a || !b) return;
    ids[i] = b; ids[i + by] = a;
    tracker.change({ t: 'order', ids: [...ids, ...archived.map(h => h.id)] });
  }

  return (
    <Screen hero={<Hero title="Habits" text={`${active.length} active.`} controls={<button type="button" className="btn gold" onClick={onAdd}>Add a habit</button>} />}>
      <div className="stack">
        <section className="card" aria-label="Active habits">
          {active.map((h, i) => (
            <div className="row" key={h.id}>
              <div><h3>{h.name}</h3><div className="soft">{h.goal === 7 ? 'Every day' : `${plural(h.goal, 'day')} a week`}. {h.key.map(k => k.label).join(', ')}</div></div>
              <div className="chips">
                <button type="button" className="btn alt" aria-label={`Move ${h.name} up`} disabled={!i} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="btn alt" aria-label={`Move ${h.name} down`} disabled={i === active.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="btn alt" aria-label={`Edit ${h.name}`} onClick={() => onEdit(h)}>Edit</button>
              </div>
            </div>
          ))}
          {!active.length && <p>No active habits.</p>}
        </section>
        {archived.length > 0 && <section className="card"><h2>Archived</h2><p className="soft">Hidden from your day. Their history is kept.</p>
          {archived.map(h => <div className="row keep" key={h.id}><h3>{h.name}</h3><button type="button" className="btn alt" onClick={() => tracker.change({ t: 'habit', habit: { ...h, archived: false } }, 50)}>Restore</button></div>)}</section>}
        {onLeave && <section className="card row keep"><div><h2>Connection</h2><p className="soft">This only forgets the sheet on this device. The sheet itself is not touched.</p></div><button type="button" className="btn alt" onClick={onLeave}>Disconnect</button></section>}
      </div>
    </Screen>
  );
}
