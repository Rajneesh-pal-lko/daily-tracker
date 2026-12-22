import { useState } from 'react';
import { IDEAS, MOODS, newHabit, plural } from '@/lib/constants';
import { addDays, format, monday, parse } from '@/lib/dates';
import { dayShare, mark, streak, week } from '@/lib/stats';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import { Arrows, Chip, Face, Icon, Mark, Screen, Sign, paint } from './ui';

export function Today({ data, now, date, onDate, onAdd, onManage }: {
  data: TrackerData; now: string; date: string; onDate: (d: string) => void; onAdd: () => void; onManage: () => void;
}) {
  const habits = data.habits.filter(h => !h.archived);
  const day = data.log[date], yesterday = addDays(now, -1);
  const marked = habits.filter(h => day?.v[h.id]).length;
  const missing = habits.filter(h => h.goal === 7 && h.start < now && !data.log[yesterday]?.v[h.id]).length;
  const title = date === now ? 'Today' : date === yesterday ? 'Yesterday' : format(date, { weekday: 'long' });
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday(date), i));

  if (!habits.length) return <Screen title="What do you want to track?" text="Pick two or three to start. Small and steady works best, and you can add more any time."><FirstHabits onAdd={onAdd} /></Screen>;

  return (
    <Screen title={title}
      text={<>{format(date, { weekday: date === now || date === yesterday ? 'long' : undefined, day: 'numeric', month: 'long', year: 'numeric' })}{date !== now && <> · <button type="button" className="link" onClick={() => onDate(now)}>Back to today</button></>}</>}
      controls={<Arrows what="week" onPrev={() => onDate(addDays(date, -7))} onNext={() => onDate(addDays(date, 7) > now ? now : addDays(date, 7))} atEnd={monday(date) >= monday(now)} />}
      band={<div className="week">{days.map(d => {
        const share = dayShare(habits, data.log, d);
        return (
          <button type="button" key={d} aria-pressed={d === date} disabled={d > now} onClick={() => onDate(d)}
            aria-label={`${format(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${share === null ? 'nothing marked' : `${Math.round(share * 100)}% done`}`}>
            <span>{format(d, { weekday: 'short' })}</span><b>{parse(d).getDate()}</b><i><i style={{ width: `${(share ?? 0) * 100}%` }} /></i>
          </button>
        );
      })}</div>}>
      <div className="stack">
        {date === now && missing > 0 && <div className="nudge"><span>{missing === 1 ? 'One square is' : `${missing} squares are`} still blank from yesterday.</span><button type="button" className="link" onClick={() => onDate(yesterday)}>Fill in yesterday</button></div>}
        <section aria-label="Habits">
          <div className="head"><h2>{marked === habits.length ? 'All coloured in. Well done.' : `${marked} of ${habits.length} coloured in`}</h2><button type="button" className="link" onClick={onManage}>Edit habits</button></div>
          <div className="tiles">
            {habits.map(h => <Tile key={h.id + date} habit={h} data={data} now={now} date={date} />)}
            <button type="button" className="add" onClick={onAdd}><Icon d="M12 5v14M5 12h14" size={26} />Add a habit</button>
          </div>
        </section>
        <section className="card day">
          <div><h2>How was the day?</h2>
            <div className="moods" role="group" aria-label="Mood">{MOODS.map(m => {
              const on = day?.mood === m.label;
              return <button type="button" key={m.label} aria-pressed={on} onClick={() => tracker.change({ t: 'day', date, field: 'mood', v: on ? '' : m.label })}><Face mood={m.label} size={44} />{m.label}</button>;
            })}</div></div>
          <div><label htmlFor="note">One line about it</label>
            <textarea id="note" maxLength={5000} value={day?.note ?? ''} placeholder="What went well? What got in the way?"
              onChange={e => tracker.change({ t: 'day', date, field: 'note', v: e.target.value }, 1200)} /></div>
        </section>
      </div>
    </Screen>
  );
}

/** Tap anywhere on the tile to colour it in. The other colours of the key open from the dots. */
function Tile({ habit: h, data, now, date }: { habit: Habit; data: TrackerData; now: string; date: string }) {
  const [open, setOpen] = useState(false);
  const [tapped, setTapped] = useState(false); // only a tap plays the colour flooding in, not opening the page
  const current = mark(h, data.log, date), main = h.key[0]!;
  const s = streak(h, data.log, now), done = week(h, data.log, date).done;
  const set = (v: string) => { setTapped(true); tracker.change({ t: 'set', date, id: h.id, v }); };

  return (
    <article className={`tile${current ? ' on' : ''}${open ? ' open' : ''}${tapped ? ' tapped' : ''}`} aria-label={h.name} style={paint((current ?? main).color)}>
      <button type="button" className="tap" aria-pressed={!!current} onClick={() => set(current ? '' : main.label)}
        aria-label={current ? `${h.name}: ${current.label}. Clear` : `Mark ${h.name}: ${main.label}`} />
      <div className="tile-text">
        {current && <i className="flood" key={current.label} />}
        <h3>{h.name}</h3>
        <p>{current ? current.label : h.goal < 7 ? `${done} of ${h.goal} this week` : 'Every day'}</p>
        <div className="tile-foot">
          <span>{s.run > 1 ? `${plural(s.run, s.unit)} in a row` : ' '}</span>
          <span className="recent" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map(d => <Mark key={d} mark={mark(h, data.log, d)} />)}</span>
        </div>
        <span className="check">{current ? <Sign mark={current} size={26} /> : null}</span>
      </div>
      <button type="button" className="more" aria-label={`Other choices for ${h.name}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon d="M6 12h.01M12 12h.01M18 12h.01" /></button>
      {open && <div className="chips choices" role="group" aria-label={`Choices for ${h.name}`}>{h.key.map(k => {
        const on = current?.label === k.label;
        return <Chip key={k.label} color={k.color} pressed={on} onClick={() => { set(on ? '' : k.label); setOpen(false); }}><Mark mark={k} />{k.label}</Chip>;
      })}</div>}
    </article>
  );
}

function FirstHabits({ onAdd }: { onAdd: () => void }) {
  const [picks, setPicks] = useState<string[]>([]);
  const toggle = (i: string) => setPicks(p => (p.includes(i) ? p.filter(x => x !== i) : [...p, i]));
  const start = () => picks.forEach(name => tracker.change({ t: 'habit', habit: newHabit(name) }, 50));
  return (
    <div className="stack">
      <div className="ideas">{IDEAS.map(g => <div key={g.group}><h3>{g.group}</h3><div className="chips">{g.ideas.map(i => <Chip key={i} pressed={picks.includes(i)} onClick={() => toggle(i)}>{i}</Chip>)}</div></div>)}</div>
      <div className="chips">
        <button type="button" className="btn" disabled={!picks.length} onClick={start}>Start with {picks.length ? plural(picks.length, 'habit') : 'these'}</button>
        <button type="button" className="btn alt" onClick={onAdd}>Write my own</button>
      </div>
      {picks.length > 4 && <p className="soft">That is a lot at once. Three is easier to keep up, and you can add the rest later.</p>}
    </div>
  );
}
