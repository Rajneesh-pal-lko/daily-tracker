import { Fragment, useState } from 'react';
import { percent, plural } from '@/lib/constants';
import { MONTHS, daysInMonth, format } from '@/lib/dates';
import { countsAsDone, mark, rate, streak } from '@/lib/stats';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Chip, Hero, Screen, Stepper } from './ui';

export function Year({ data, now, onAdd, onEdit, notify }: {
  data: TrackerData; now: string; onAdd: () => void; onEdit: (h: Habit) => void; notify: Notify;
}) {
  const thisYear = Number(now.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [habitId, setHabitId] = useState('');
  const [brushIndex, setBrush] = useState(0);
  const habits = data.habits.filter(h => !h.archived);
  const h = habits.find(x => x.id === habitId) ?? habits[0];
  if (!h) return <Screen hero={<Hero title="Your year" text="Add a habit to start colouring." />}><div className="card"><button type="button" className="btn" onClick={onAdd}>Add a habit</button></div></Screen>;

  const brush = h.key[brushIndex] ?? h.key[0]!;
  const s = streak(h, data.log, now);
  const totals = Array<number>(12).fill(0);
  const counts = new Map<string, number>();
  for (const d in data.log) if (d.startsWith(`${year}-`)) {
    const k = mark(h, data.log, d);
    if (!k) continue;
    counts.set(k.label, (counts.get(k.label) ?? 0) + 1);
    if (countsAsDone(k)) totals[Number(d.slice(5, 7)) - 1]! += 1;
  }

  function paint(date: string) {
    if (!h) return;
    const before = data.log[date]?.v[h.id] ?? '';
    const v = mark(h, data.log, date)?.label === brush.label ? '' : brush.label;
    tracker.change({ t: 'set', date, id: h.id, v });
    notify(`${format(date, { day: 'numeric', month: 'short' })}: ${v || 'cleared'}`, () => tracker.change({ t: 'set', date, id: h.id, v: before }));
  }

  return (
    <Screen hero={<Hero title={`Track my ${h.name}`} text={h.why ? `Why: ${h.why}` : 'One square a day.'} controls={
      <div className="step">
        <select aria-label="Habit" value={h.id} onChange={e => { setHabitId(e.target.value); setBrush(0); }}>{habits.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <Stepper what="year" onPrev={() => setYear(y => y - 1)} onNext={() => setYear(y => y + 1)} atEnd={year >= thisYear}><b>{year}</b></Stepper>
      </div>} />}>
      <div className="cols">
        <section className="card"><div className="yr">
          <i />{MONTHS.map(m => <b key={m} title={m}>{m[0]}</b>)}
          {Array.from({ length: 31 }, (_, r) => (
            <Fragment key={r}>
              <span className="d">{r + 1}</span>
              {MONTHS.map((name, m) => {
                if (r >= daysInMonth(year, m)) return <i key={m} />;
                const d = `${year}-${String(m + 1).padStart(2, '0')}-${String(r + 1).padStart(2, '0')}`, k = mark(h, data.log, d);
                const text = `${r + 1} ${name}: ${k?.label ?? 'blank'}`;
                return <button type="button" key={m} className={d === now ? 'now' : undefined} style={{ background: k?.color }} title={text} aria-label={text} disabled={d > now} onClick={() => paint(d)} />;
              })}
            </Fragment>
          ))}
          <span className="d" aria-label="Total">Σ</span>{totals.map((n, i) => <b key={i}>{n || ''}</b>)}
        </div></section>
        <div className="stack">
          <section className="card stack">
            <div><h2>Colour key</h2><p className="soft">Choose a colour, then tap squares. Tap again to clear. The bottom row (Σ) totals the days done or partly done.</p></div>
            {h.key.map((k, i) => <div className="head" key={k.label}><Chip color={k.color} pressed={k === brush} onClick={() => setBrush(i)}>{k.label}</Chip><span>{plural(counts.get(k.label) ?? 0, 'day')}</span></div>)}
          </section>
          <section className="card stack">
            <div className="nums">
              <div><div className="big">{s.run}</div><span className="soft">{s.unit}s in a row now</span></div>
              <div><div className="big">{s.best}</div><span className="soft">best {s.unit} streak</span></div>
              <div><div className="big">{percent(rate(h, data.log, `${year}-01-01`, `${year}-12-31`, now))}</div><span className="soft">of your {year} plan done</span></div>
              <div><div className="big">{h.goal}</div><span className="soft">{h.goal === 1 ? 'day' : 'days'} a week is the goal</span></div>
            </div>
            <div><h3>Streak badges, in {s.unit}s</h3><div className="badges">{s.badges.map(b => <span key={b} className={s.best >= b ? 'got' : undefined} title={s.best >= b ? 'Reached' : 'Not reached yet'}>{b}</span>)}</div></div>
            {h.reward && <p><b>Reward:</b> {h.reward}</p>}
            <button type="button" className="btn alt" onClick={() => onEdit(h)}>Edit habit</button>
          </section>
        </div>
      </div>
    </Screen>
  );
}
