import { useState } from 'react';
import { IDEAS, MOODS, newHabit, plural } from '@/lib/constants';
import { addDays, format, monday, parse } from '@/lib/dates';
import { mark, streak } from '@/lib/stats';
import type { TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import { Chip, Hero, Screen, Stepper } from './ui';

export function Today({ data, now, date, onDate, onAdd }: {
  data: TrackerData; now: string; date: string; onDate: (d: string) => void; onAdd: () => void;
}) {
  const habits = data.habits.filter(h => !h.archived);
  const day = data.log[date];
  const marked = habits.filter(h => day?.v[h.id]).length;
  const when = date === now ? 'Today' : date === addDays(now, -1) ? 'Yesterday' : format(date, { year: 'numeric' });
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday(date), i));
  const progress = !habits.length ? '' : marked === habits.length ? '. Everything is marked.' : `. ${marked} of ${habits.length} marked.`;

  return (
    <Screen hero={
      <Hero title={format(date, { weekday: 'long', day: 'numeric', month: 'long' })} text={when + progress}
        controls={<Stepper what="day" onPrev={() => onDate(addDays(date, -1))} onNext={() => onDate(addDays(date, 1))} atEnd={date >= now}>
          {date !== now && <button type="button" onClick={() => onDate(now)}>Today</button>}
        </Stepper>}>
        {habits.length > 0 && <div className="week">{week.map(d => (
          <button type="button" key={d} aria-pressed={d === date} disabled={d > now} onClick={() => onDate(d)} aria-label={format(d, { weekday: 'long', day: 'numeric', month: 'long' })}>
            <span>{format(d, { weekday: 'short' })}<b>{parse(d).getDate()}</b></span>
            <span className="minis">{habits.map(h => <i key={h.id} style={{ background: mark(h, data.log, d)?.color }} />)}</span>
          </button>
        ))}</div>}
      </Hero>
    }>
      {!habits.length ? <FirstHabits onAdd={onAdd} /> : (
        <div className="cols">
          <section className="card" aria-label="Habits">{habits.map(h => {
            const s = streak(h, data.log, now), current = mark(h, data.log, date);
            return (
              <div className="row" key={h.id}>
                <div><h3>{h.name}</h3><div className="soft">{s.run ? `${plural(s.run, s.unit)} in a row` : h.goal < 7 ? `${plural(h.goal, 'day')} a week` : 'Every day'}</div></div>
                <div className="chips" role="group" aria-label={h.name}>{h.key.map(k => {
                  const on = current?.label === k.label;
                  return <Chip key={k.label} color={k.color} pressed={on} onClick={() => tracker.change({ t: 'set', date, id: h.id, v: on ? '' : k.label })}>{k.label}</Chip>;
                })}</div>
              </div>
            );
          })}</section>
          <section className="card stack">
            <h2>How was the day?</h2>
            <div className="chips" role="group" aria-label="Mood">{MOODS.map(m => {
              const on = day?.mood === m.label;
              return <Chip key={m.label} color={m.color} pressed={on} onClick={() => tracker.change({ t: 'day', date, field: 'mood', v: on ? '' : m.label })}>{m.label}</Chip>;
            })}</div>
            <div><label htmlFor="note">Note</label>
              <textarea id="note" maxLength={5000} value={day?.note ?? ''} placeholder="What went well? What got in the way?"
                onChange={e => tracker.change({ t: 'day', date, field: 'note', v: e.target.value }, 1200)} /></div>
          </section>
        </div>
      )}
    </Screen>
  );
}

function FirstHabits({ onAdd }: { onAdd: () => void }) {
  const [picks, setPicks] = useState<string[]>([]);
  const start = () => picks.forEach(name => tracker.change({ t: 'habit', habit: newHabit(name) }, 50));
  return (
    <div className="card stack">
      <h2>What do you want to track?</h2>
      <p className="soft">Pick a few to start. You can rename them, add your own and choose colours later.</p>
      <div className="chips">{IDEAS.map(i => <Chip key={i} pressed={picks.includes(i)} onClick={() => setPicks(p => (p.includes(i) ? p.filter(x => x !== i) : [...p, i]))}>{i}</Chip>)}</div>
      <div className="chips">
        <button type="button" className="btn" disabled={!picks.length} onClick={start}>Start with {picks.length ? plural(picks.length, 'habit') : 'these'}</button>
        <button type="button" className="btn alt" onClick={onAdd}>Write my own</button>
      </div>
    </div>
  );
}
