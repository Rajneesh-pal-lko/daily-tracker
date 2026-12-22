import { useState } from 'react';
import { IDEAS, MOODS, newHabit, plural } from '@/lib/constants';
import { addDays, format, monday, parse } from '@/lib/dates';
import { dayShare, mark, streak, week } from '@/lib/stats';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import { Arrows, Chip, Icon, Screen, Sign, paint } from './ui';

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
      text={<>{format(date, { day: 'numeric', month: 'long', year: 'numeric' })}{date !== now && <> · <button type="button" className="link" onClick={() => onDate(now)}>Back to today</button></>}</>}
      controls={<Arrows what="week" onPrev={() => onDate(addDays(date, -7))} onNext={() => onDate(addDays(date, 7) > now ? now : addDays(date, 7))} atEnd={monday(date) >= monday(now)} />}
      band={<div className="week">{days.map(d => {
        const share = dayShare(habits, data.log, d);
        return (
          <button type="button" key={d} aria-pressed={d === date} disabled={d > now} onClick={() => onDate(d)}
            aria-label={`${format(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${share === null ? 'nothing marked' : `${Math.round(share * 100)}% done`}`}>
            <i style={{ height: `${(share ?? 0) * 100}%` }} /><span>{format(d, { weekday: 'short' })}</span><b>{parse(d).getDate()}</b>
          </button>
        );
      })}</div>}>
      <div className="cols">
        <section className="stack tight" aria-label="Habits">
          {date === now && missing > 0 && <div className="card nudge"><span>{missing === 1 ? 'One square is' : `${missing} squares are`} still blank from yesterday.</span><button type="button" className="link" onClick={() => onDate(yesterday)}>Fill in yesterday</button></div>}
          <div className="head"><h2>{marked === habits.length ? 'All marked. Well done.' : `${marked} of ${habits.length} marked`}</h2><button type="button" className="link" onClick={onManage}>Edit habits</button></div>
          {habits.map(h => <HabitRow key={h.id} habit={h} data={data} now={now} date={date} />)}
          <button type="button" className="add" onClick={onAdd}><Icon d="M12 5v14M5 12h14" size={20} />Add a habit</button>
        </section>
        <section className="card stack">
          <h2>How was the day?</h2>
          <div className="moods" role="group" aria-label="Mood">{MOODS.map(m => {
            const on = day?.mood === m.label;
            return <Chip key={m.label} color={m.color} pressed={on} onClick={() => tracker.change({ t: 'day', date, field: 'mood', v: on ? '' : m.label })}>{m.label}</Chip>;
          })}</div>
          <div><label htmlFor="note">One line about it</label>
            <textarea id="note" maxLength={5000} value={day?.note ?? ''} placeholder="What went well? What got in the way?"
              onChange={e => tracker.change({ t: 'day', date, field: 'note', v: e.target.value }, 1200)} /></div>
        </section>
      </div>
    </Screen>
  );
}

/** One tap on the square marks the habit with its first colour. The other colours open below. */
function HabitRow({ habit: h, data, now, date }: { habit: Habit; data: TrackerData; now: string; date: string }) {
  const [open, setOpen] = useState(false);
  const current = mark(h, data.log, date), main = h.key[0]!;
  const s = streak(h, data.log, now), done = week(h, data.log, date).done;
  const set = (v: string) => tracker.change({ t: 'set', date, id: h.id, v });
  const facts = [h.goal < 7 && `${done} of ${h.goal} this week`, s.run > 1 && `${plural(s.run, s.unit)} in a row`].filter(Boolean).join(' · ');

  return (
    <article className="card habit" aria-label={h.name}>
      <div className="habit-main">
        <div className="habit-text">
          <h3>{h.name}</h3>
          <div className="recent"><span className="dots" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map(d => <i key={d} style={{ background: mark(h, data.log, d)?.color }} />)}</span><span>{current ? current.label : facts || 'Every day'}{current && facts ? ` · ${facts}` : ''}</span></div>
        </div>
        <button type="button" className="more" aria-label={`Other choices for ${h.name}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon d="M6 12h.01M12 12h.01M18 12h.01" /></button>
        <button type="button" className="square" style={paint(current?.color)} aria-pressed={!!current} onClick={() => set(current ? '' : main.label)}
          aria-label={current ? `${h.name}: ${current.label}. Clear` : `Mark ${h.name}: ${main.label}`}>{current ? <Sign key={current.label} mark={current} size={30} /> : <Icon d="M5 12.5l4.5 4.5L19 7.5" size={26} />}</button>
      </div>
      {open && <div className="chips" role="group" aria-label={`Choices for ${h.name}`}>{h.key.map(k => {
        const on = current?.label === k.label;
        return <Chip key={k.label} color={k.color} pressed={on} onClick={() => { set(on ? '' : k.label); setOpen(false); }}><Sign mark={k} size={18} />{k.label}</Chip>;
      })}</div>}
    </article>
  );
}

function FirstHabits({ onAdd }: { onAdd: () => void }) {
  const [picks, setPicks] = useState<string[]>([]);
  const toggle = (i: string) => setPicks(p => (p.includes(i) ? p.filter(x => x !== i) : [...p, i]));
  const start = () => picks.forEach(name => tracker.change({ t: 'habit', habit: newHabit(name) }, 50));
  return (
    <div className="card stack">
      {IDEAS.map(g => <div key={g.group}><h3>{g.group}</h3><div className="chips">{g.ideas.map(i => <Chip key={i} pressed={picks.includes(i)} onClick={() => toggle(i)}>{i}</Chip>)}</div></div>)}
      <div className="chips">
        <button type="button" className="btn" disabled={!picks.length} onClick={start}>Start with {picks.length ? plural(picks.length, 'habit') : 'these'}</button>
        <button type="button" className="btn alt" onClick={onAdd}>Write my own</button>
      </div>
      {picks.length > 4 && <p className="soft">That is a lot at once. Three is easier to keep up, and you can add the rest later.</p>}
    </div>
  );
}
