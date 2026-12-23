import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import { percent, plural } from '@/lib/constants';
import { MONTHS, addDays, daysInMonth, format, monday } from '@/lib/dates';
import { howOften } from '@/lib/plan';
import { averageRate, countsAsDone, dayShare, isColoured, mark, rate, streak } from '@/lib/stats';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Arrows, Chip, Icon, Mark, Screen, markClass, paint, wordOf } from './ui';

export const shade = (share: number | null) => (share === null ? undefined : ({ '--share': `${Math.round(15 + share * 85)}%` } as CSSProperties));

export function Year({ data, now, onAdd, onEdit, onOpenDay, notify }: {
  data: TrackerData; now: string; onAdd: () => void; onEdit: (h: Habit) => void; onOpenDay: (d: string) => void; notify: Notify;
}) {
  const thisYear = Number(now.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [habitId, setHabitId] = useState('');
  const habits = data.habits.filter(h => !h.archived);
  const h = habits.find(x => x.id === habitId);
  if (!habits.length) return <Screen title="Your year" text="Add a habit to start colouring."><div className="card"><button type="button" className="btn" onClick={onAdd}>Add a habit</button></div></Screen>;

  const shares = Object.keys(data.log).filter(d => d.startsWith(`${year}-`) && d <= now && isColoured(habits, data.log, d)).map(d => dayShare(habits, data.log, d));

  return (
    <Screen title={h ? `Track my ${h.name}` : `My ${year}`} text={h ? h.why || 'One square a day.' : `${plural(shares.length, 'day')} coloured, ${shares.filter(s => s === 1).length} of them perfect. ${percent(averageRate(habits, data.log, `${year}-01-01`, `${year}-12-31`, now))} of your goals reached.`}
      controls={<div className="year-step"><b>{year}</b><Arrows what="year" onPrev={() => setYear(y => y - 1)} onNext={() => setYear(y => y + 1)} atEnd={year >= thisYear} /></div>}
      band={<div className="picker" role="group" aria-label="Show">{[{ id: '', name: 'All habits', color: '' }, ...habits.map(x => ({ id: x.id, name: x.name, color: x.key[0]!.color }))].map(x => <button type="button" key={x.id} aria-pressed={x.id === (h?.id ?? '')} onClick={() => setHabitId(x.id)}>{x.id && <i style={paint(x.color)} />}{x.name}</button>)}</div>}>
      {h ? <OneHabit key={h.id} h={h} data={data} now={now} year={year} onEdit={onEdit} notify={notify} /> : <Everything habits={habits} data={data} now={now} year={year} onOpenDay={onOpenDay} onPick={id => { setHabitId(id); scrollTo(0, 0); }} />}
    </Screen>
  );
}

/** Months across, days down, as in the printed journal. */
function Grid({ year, now, square, onPick, foot }: {
  year: number; now: string; square: (d: string) => { style?: CSSProperties; className?: string; text: string }; onPick: (d: string) => void; foot?: ReactNode;
}) {
  return (
    <div className="grid">
      <i />{MONTHS.map(m => <b key={m} title={m}>{m[0]}</b>)}
      {Array.from({ length: 31 }, (_, r) => (
        <Fragment key={r}>
          <span>{r + 1}</span>
          {MONTHS.map((name, m) => {
            if (r >= daysInMonth(year, m)) return <i key={m} />;
            const d = `${year}-${String(m + 1).padStart(2, '0')}-${String(r + 1).padStart(2, '0')}`, s = square(d), text = `${r + 1} ${name}: ${s.text}`;
            return <button type="button" key={m} className={`${s.className ?? ''}${d === now ? ' now' : ''}`} style={s.style} title={text} aria-label={text} disabled={d > now} onClick={() => onPick(d)} />;
          })}
        </Fragment>
      ))}
      {foot}
    </div>
  );
}

function Everything({ habits, data, now, year, onOpenDay, onPick }: { habits: Habit[]; data: TrackerData; now: string; year: number; onOpenDay: (d: string) => void; onPick: (id: string) => void }) {
  return (
    <div className="cols">
      <section className="card">
        <h2>All habits together</h2>
        <Grid year={year} now={now} onPick={onOpenDay} square={d => { const s = dayShare(habits, data.log, d); return { style: shade(s), className: s === null ? '' : 'shade', text: s === null ? 'blank' : `${percent(s)} done` }; }} />
        <div className="scale"><span>Less</span>{[0, 0.25, 0.5, 0.75, 1].map(s => <i key={s} className="shade" style={shade(s)} />)}<span>More</span></div>
      </section>
      <div className="stack">
        {habits.map(h => (
          <button type="button" className="card strip" key={h.id} onClick={() => onPick(h.id)} aria-label={`Open the year of ${h.name}`}>
            <span className="head"><b>{h.name}</b><span className="soft">{percent(rate(h, data.log, `${year}-01-01`, `${year}-12-31`, now))} of goal</span></span>
            <Strip h={h} data={data} year={year} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** A year of one habit in one small picture: weeks across, Monday to Sunday down. */
function Strip({ h, data, year }: { h: Habit; data: TrackerData; year: number }) {
  const start = monday(`${year}-01-01`), paths = new Map<string, string>();
  for (let i = 0, d = start; d <= `${year}-12-31`; i++, d = addDays(d, 1)) {
    if (d < `${year}-01-01`) continue;
    const k = mark(h, data.log, d), x = Math.floor(i / 7) * 10, y = (i % 7) * 10;
    const [color, shape] = !k ? ['var(--empty)', `M${x} ${y}h8v8h-8z`] : k.kind === 'done' ? [k.color, `M${x} ${y}h8v8h-8z`] : k.kind === 'partly' ? [k.color, `M${x} ${y}h8l-8 8z`] : k.kind === 'rest' ? [k.color, `M${x} ${y}h8v8h-8zM${x + 2} ${y + 2}v4h4v-4z`] : ['var(--empty)', `M${x} ${y}h8v8h-8z`];
    paths.set(color, (paths.get(color) ?? '') + shape);
  }
  return <svg viewBox="0 0 538 68" aria-hidden="true">{[...paths].map(([color, d]) => <path key={color} d={d} style={{ fill: color }} fillRule="evenodd" />)}</svg>;
}

function OneHabit({ h, data, now, year, onEdit, notify }: { h: Habit; data: TrackerData; now: string; year: number; onEdit: (h: Habit) => void; notify: Notify }) {
  const [brushIndex, setBrush] = useState(0);
  const brush = h.key[brushIndex] ?? h.key[0]!;
  const s = streak(h, data.log, now), next = s.badges.find(b => b > s.best);
  const totals = Array<number>(12).fill(0), counts = new Map<string, number>();
  for (const d in data.log) if (d.startsWith(`${year}-`)) {
    const k = mark(h, data.log, d);
    if (!k) continue;
    counts.set(k.label, (counts.get(k.label) ?? 0) + 1);
    if (countsAsDone(k)) totals[Number(d.slice(5, 7)) - 1]! += 1;
  }

  function color(date: string) {
    const before = data.log[date]?.v[h.id] ?? '';
    const v = before && mark(h, data.log, date)?.label === brush.label ? '' : brush.label;
    tracker.change({ t: 'set', date, id: h.id, v });
    notify(`${format(date, { day: 'numeric', month: 'short' })}: ${v || 'cleared'}`, () => tracker.change({ t: 'set', date, id: h.id, v: before }));
  }

  return (
    <div className="cols">
      <section className="card stack">
        <div><h2>Pick a colour, then tap the squares</h2>
          <div className="chips" role="group" aria-label="Colour key">{h.key.map((k, i) => <Chip key={k.label} color={k.color} pressed={k === brush} onClick={() => setBrush(i)}><Mark mark={k} />{k.label}<small>{counts.get(k.label) ?? 0}</small></Chip>)}</div></div>
        <Grid year={year} now={now} onPick={color} square={d => { const k = mark(h, data.log, d); return { style: paint(k?.color), className: markClass(k, d < h.start), text: wordOf(k) }; }}
          foot={<><span title="Days done or partly done">Total</span>{totals.map((n, i) => <b key={i}>{n || ''}</b>)}</>} />
      </section>
      <div className="stack">
        <section className="card nums">
          <div><div className="big">{s.run}</div><span className="soft">{s.unit} streak now</span></div>
          <div><div className="big">{s.best}</div><span className="soft">best {s.unit} streak</span></div>
          <div className="wide"><div className="big">{percent(rate(h, data.log, `${year}-01-01`, `${year}-12-31`, now))}</div><span className="soft">of your goal in {year}: {howOften(h).toLowerCase()}</span></div>
        </section>
        <section className="card stack">
          <div><h2>Streak badges</h2><p className="soft">{next ? `Next: ${plural(next, s.unit)}.` : 'You have them all.'} {s.unit === 'day' ? 'One missed day a week is forgiven.' : `Each ${s.unit} with ${plural(h.monthly ?? h.goal, 'day')} counts.`}</p></div>
          <div className="badges">{s.badges.map(b => <span key={b} className={s.best >= b ? 'got' : undefined} title={s.best >= b ? 'Reached' : 'Not reached yet'}>{b}</span>)}</div>
          {h.reward && <p><Icon d="M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-5 0-5-5-2-5 1.5 0 2 2 2 5 0-3 .5-5 2-5 3 0 3 5-2 5" size={20} /> {h.reward}</p>}
          <button type="button" className="btn alt" onClick={() => onEdit(h)}>Edit habit</button>
        </section>
      </div>
    </div>
  );
}
