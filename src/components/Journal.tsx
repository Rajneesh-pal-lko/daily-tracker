import { useState } from 'react';
import { GREY, MOODS, plural } from '@/lib/constants';
import { format } from '@/lib/dates';
import type { TrackerData } from '@/lib/types';
import { Screen, paint } from './ui';

export function Journal({ data, onOpenDay }: { data: TrackerData; onOpenDay: (d: string) => void }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = Object.entries(data.log).filter(([, day]) => day.note).sort(([a], [b]) => (a < b ? 1 : -1));
  const found = all.filter(([d, day]) => !q || `${day.note} ${day.mood ?? ''} ${format(d, { day: 'numeric', month: 'long', year: 'numeric' })}`.toLowerCase().includes(q));

  return (
    <Screen title="Journal" text={all.length ? `${plural(all.length, 'day')} with a note.` : 'Notes you write on the Today screen collect here.'}>
      <div className="narrow stack">
        <div><label htmlFor="search">Search your notes</label><input id="search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="gym, sleep, rough…" /></div>
        {found.map(([d, day]) => (
          <article className="card entry" key={d}>
            <i style={paint(MOODS.find(m => m.label === day.mood)?.color ?? (day.mood ? GREY : undefined))} />
            <div><button type="button" className="link" onClick={() => onOpenDay(d)}>{format(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</button>{day.mood && <span className="soft"> · {day.mood}</span>}<p>{day.note}</p></div>
          </article>
        ))}
        {!found.length && <p className="soft">{q ? 'No note matches that.' : 'No notes yet.'}</p>}
      </div>
    </Screen>
  );
}
