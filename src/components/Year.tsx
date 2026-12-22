import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import { percent, plural } from '@/lib/constants';
import { MONTHS, daysInMonth, format } from '@/lib/dates';
import { averageRate, countsAsDone, dayShare, mark, rate, streak } from '@/lib/stats';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Arrows, Chip, Icon, Screen, Sign, paint } from './ui';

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

  return (
    <Screen title={h ? `Track my ${h.name}` : `My ${year} in squares`} text={h ? h.why || 'One square a day.' : 'Every square is a day. The deeper the green, the more you did.'}
      controls={<div className="year-step"><b>{year}</b><Arrows what="year" onPrev={() => setYear(y => y - 1)} onNext={() => setYear(y => y + 1)} atEnd={year >= thisYear} /></div>}
      band={<div className="picker" role="group" aria-label="Show">{[{ id: '', name: 'All habits' }, ...habits].map(x => <button type="button" key={x.id} aria-pressed={x.id === (h?.id ?? '')} onClick={() => setHabitId(x.id)}>{x.name}</button>)}</div>}>
      {h ? <OneHabit key={h.id} h={h} data={data} now={now} year={year} onEdit={onEdit} notify={notify} /> : <Everything habits={habits} data={data} now={now} year={year} onOpenDay={onOpenDay} />}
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

function Everything({ habits, data, now, year, onOpenDay }: { habits: Habit[]; data: TrackerData; now: string; year: number; onOpenDay: (d: string) => void }) {
  const shares = Object.keys(data.log).filter(d => d.startsWith(`${year}-`) && d <= now).map(d => dayShare(habits, data.log, d)).filter(s => s !== null);
  const leaders = habits.map(h => ({ h, s: streak(h, data.log, now) })).filter(x => x.s.run > 1).sort((a, b) => b.s.run * (b.s.unit === 'week' ? 7 : 1) - a.s.run * (a.s.unit === 'week' ? 7 : 1)).slice(0, 5);
  return (
    <div className="cols">
      <section className="card">
        <Grid year={year} now={now} onPick={onOpenDay} square={d => { const s = dayShare(habits, data.log, d); return { style: shade(s), className: s === null ? '' : 'shade', text: s === null ? 'blank' : `${percent(s)} done` }; }} />
        <div className="scale"><span>Less</span>{[0, 0.25, 0.5, 0.75, 1].map(s => <i key={s} className="shade" style={shade(s)} />)}<span>More</span></div>
      </section>
      <div className="stack">
        <section className="card nums">
          <div><div className="big">{shares.length}</div><span className="soft">{shares.length === 1 ? 'day' : 'days'} coloured</span></div>
          <div><div className="big">{shares.filter(s => s === 1).length}</div><span className="soft">perfect days</span></div>
          <div className="wide"><div className="big">{percent(averageRate(habits, data.log, `${year}-01-01`, `${year}-12-31`, now))}</div><span className="soft">of your {year} goals reached so far</span></div>
        </section>
        <section className="card"><h2>Going strong</h2>
          {leaders.map(({ h, s }) => <div className="line" key={h.id}><span>{h.name}</span><b>{plural(s.run, s.unit)}</b></div>)}
          {!leaders.length && <p className="soft">Mark a habit two days running and its streak shows here.</p>}
        </section>
        <p className="soft">Tap a square to open that day.</p>
      </div>
    </div>
  );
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
    const v = mark(h, data.log, date)?.label === brush.label ? '' : brush.label;
    tracker.change({ t: 'set', date, id: h.id, v });
    notify(`${format(date, { day: 'numeric', month: 'short' })}: ${v || 'cleared'}`, () => tracker.change({ t: 'set', date, id: h.id, v: before }));
  }

  return (
    <div className="cols">
      <section className="card stack">
        <div><h2>Pick a colour, then tap the squares</h2>
          <div className="chips" role="group" aria-label="Colour key">{h.key.map((k, i) => <Chip key={k.label} color={k.color} pressed={k === brush} onClick={() => setBrush(i)}><Sign mark={k} size={18} />{k.label}<small>{counts.get(k.label) ?? 0}</small></Chip>)}</div></div>
        <Grid year={year} now={now} onPick={color} square={d => { const k = mark(h, data.log, d); return { style: paint(k?.color), className: k ? 'on' : '', text: k?.label ?? 'blank' }; }}
          foot={<><span title="Days done or partly done">Total</span>{totals.map((n, i) => <b key={i}>{n || ''}</b>)}</>} />
      </section>
      <div className="stack">
        <section className="card nums">
          <div><div className="big">{s.run}</div><span className="soft">{s.unit} streak now</span></div>
          <div><div className="big">{s.best}</div><span className="soft">best {s.unit} streak</span></div>
          <div className="wide"><div className="big">{percent(rate(h, data.log, `${year}-01-01`, `${year}-12-31`, now))}</div><span className="soft">of your goal in {year}: {h.goal === 7 ? 'every day' : `${plural(h.goal, 'day')} a week`}</span></div>
        </section>
        <section className="card stack">
          <div><h2>Streak badges</h2><p className="soft">{next ? `Next: ${plural(next, s.unit)}.` : 'You have them all.'} {s.unit === 'day' ? 'One missed day a week is forgiven.' : `Each week with ${plural(h.goal, 'day')} counts.`}</p></div>
          <div className="badges">{s.badges.map(b => <span key={b} className={s.best >= b ? 'got' : undefined} title={s.best >= b ? 'Reached' : 'Not reached yet'}>{b}</span>)}</div>
          {h.reward && <p><Icon d="M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-5 0-5-5-2-5 1.500 0 2 2 2 5 0-3 .5-5 2-5 3 0 3 5-2 5" size={20} /> {h.reward}</p>}
          <button type="button" className="btn alt" onClick={() => onEdit(h)}>Edit habit</button>
        </section>
      </div>
    </div>
  );
}
