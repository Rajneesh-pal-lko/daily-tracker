import { useState } from 'react';
import { plural } from '@/lib/constants';
import { format } from '@/lib/dates';
import type { TrackerData } from '@/lib/types';
import { Hero, Screen } from './ui';

export function Journal({ data, onOpenDay }: { data: TrackerData; onOpenDay: (d: string) => void }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = Object.entries(data.log).filter(([, day]) => day.note).sort(([a], [b]) => (a < b ? 1 : -1));
  const found = all.filter(([d, day]) => !q || `${day.note} ${day.mood ?? ''} ${format(d, { day: 'numeric', month: 'long', year: 'numeric' })}`.toLowerCase().includes(q));

  return (
    <Screen hero={<Hero title="Journal" text={all.length ? `${plural(all.length, 'day')} with a note.` : 'Notes you write on the Today page collect here.'} />}>
      <div className="card stack">
        <div><label htmlFor="search">Search your notes</label><input id="search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="gym, sleep, rough…" /></div>
        <div>
          {found.map(([d, day]) => (
            <article className="entry" key={d}>
              <button type="button" className="link" onClick={() => onOpenDay(d)}>{format(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</button> <span className="soft">{day.mood}</span>
              <p>{day.note}</p>
            </article>
          ))}
          {!found.length && <p className="soft">{q ? 'No note matches that.' : 'No notes yet.'}</p>}
        </div>
      </div>
    </Screen>
  );
}
