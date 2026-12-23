import { Fragment, useState, type CSSProperties } from 'react';
import { MOODS, percent, plural } from '@/lib/constants';
import { addMonths, format, monthDays, parse } from '@/lib/dates';
import { between } from '@/lib/agenda';
import type { Combined } from '@/lib/calendar';
import { isClosed, isDaily } from '@/lib/plan';
import { averageRate, countsAsDone, dayShare, isColoured, mark, rate } from '@/lib/stats';
import { dates } from '@/lib/occasions';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { KindSign, lookOf } from './PlanCard';
import { Arrows, Face, Mark, Screen, markClass, paint, wordOf } from './ui';
import { shade } from './Year';

/* Four clear steps, so the day number is easy to read on each. */
const step4 = (s: number | null) => (s === null ? null : s < 0.3 ? 0 : s < 0.6 ? 0.15 : s < 0.85 ? 0.88 : 1);

export function Month({ data, now, google, onPlans, onOpenDay, onAdd, notify }: {
  data: TrackerData; now: string; google: Combined; onPlans: () => void; onOpenDay: (d: string) => void; onAdd: () => void; notify: Notify;
}) {
  const [month, setMonth] = useState(now.slice(0, 7));
  const days = monthDays(month), first = days[0]!, last = days[days.length - 1]!;
  const habits = data.habits.filter(h => !h.archived);
  const average = averageRate(habits, data.log, first, last, now);
  const lastMonth = monthDays(addMonths(month, -1));
  const before = averageRate(habits, data.log, lastMonth[0]!, lastMonth[lastMonth.length - 1]!, now);
  const change = average !== null && before !== null ? Math.round((average - before) * 100) : null;
  const moods = MOODS.map(m => ({ ...m, n: days.filter(d => data.log[d]?.mood === m.label).length }));
  const perfect = days.filter(d => dayShare(habits, data.log, d) === 1).length;
  const plans = between(google.occasions, [], first, last), onDay = (d: string) => plans.filter(p => p.start <= d && p.end >= d);
  const notes = days.filter(d => data.log[d]?.note).length;

  /** Each tap moves a square on: blank, then every colour of the key in turn, then blank again. */
  function step(h: Habit, d: string) {
    const before = data.log[d]?.v[h.id] ?? '', current = mark(h, data.log, d), i = current?.auto ? -1 : h.key.findIndex(k => k.label === current?.label);
    /* A blank of long ago looks the same as a missed day, so from there it goes straight to the first colour. */
    const v = h.key[i + 1]?.label ?? (current?.kind === 'missed' && isClosed(h, d, now) ? h.key[0]!.label : '');
    tracker.change({ t: 'set', date: d, id: h.id, v });
    notify(`${h.name}, ${format(d, { day: 'numeric', month: 'short' })}: ${v || 'cleared'}`, () => tracker.change({ t: 'set', date: d, id: h.id, v: before }));
  }

  return (
    <Screen title={format(first, { month: 'long' })}
      text={average === null ? `${month.slice(0, 4)}. Nothing to count yet.` : `${month.slice(0, 4)}. You reached ${percent(average)} of your goals${change ? `, ${plural(Math.abs(change), 'point')} ${change > 0 ? 'up on' : 'below'} the month before` : ''}.`}
      controls={<Arrows what="month" onPrev={() => setMonth(m => addMonths(m, -1))} onNext={() => setMonth(m => addMonths(m, 1))} atEnd={month >= now.slice(0, 7)} />}
      band={<div className="facts"><div><b>{perfect}</b>perfect {perfect === 1 ? 'day' : 'days'}</div><div><b>{days.filter(d => isColoured(habits, data.log, d)).length}</b>days coloured</div><div><b>{notes}</b>{notes === 1 ? 'note' : 'notes'}</div></div>}>
      <div className="stack">
        <section className="card"><div className="head"><h2>Every habit, every day</h2><p className="soft">Tap a square to change it. Tap again for the next colour.{habits.some(isDaily) && ' An empty day of a daily habit counts as missed after 2 days.'}</p></div>
          {habits.length ? <div className="scroll"><div className="matrix" style={{ '--days': days.length, '--habits': habits.length + 1 } as CSSProperties}>
            <i />{days.map(d => <span key={d} className={d === now ? 'day-name now' : 'day-name'}><b>{Number(d.slice(8))}</b> {format(d, { weekday: 'narrow' })}</span>)}<span className="total">Done</span>
            {habits.map(h => (
              <Fragment key={h.id}>
                <h3 style={paint(h.key[0]?.color)}><span>{h.name}</span></h3>
                {days.map(d => {
                  const k = mark(h, data.log, d), text = `${h.name}, ${format(d, { day: 'numeric', month: 'short' })}: ${wordOf(k)}`;
                  return <button type="button" key={d} className={markClass(k, d < h.start)} style={paint(k?.color)} title={text} aria-label={text} disabled={d > now} onClick={() => step(h, d)} />;
                })}
                <b className="total">{days.filter(d => countsAsDone(mark(h, data.log, d))).length}</b>
              </Fragment>
            ))}
            <h3><span>Mood</span></h3>
            {days.map(d => {
              const mood = data.log[d]?.mood, text = `Mood, ${format(d, { day: 'numeric', month: 'short' })}: ${mood ?? 'blank'}`;
              return <button type="button" key={d} className="mood" title={text} aria-label={text} disabled={d > now} onClick={() => onOpenDay(d)}>{mood ? <Face mood={mood} size={20} /> : null}</button>;
            })}
            <i />
          </div></div> : <button type="button" className="btn" onClick={onAdd}>Add a habit</button>}
          <p className="legend"><span><Mark mark={{ label: '', color: '#A9ADB8', kind: 'done' }} />Done</span><span><Mark mark={{ label: '', color: '#A9ADB8', kind: 'partly' }} />Partly</span><span><Mark mark={{ label: '', color: '#A9ADB8', kind: 'missed' }} />Missed</span><span><Mark mark={{ label: '', color: '#A9ADB8', kind: 'rest' }} />Rest day</span></p>
        </section>
        <div className="cols even">
          <section className="card stack"><div><h2>The month as a calendar</h2>
            <div className="calendar">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d}>{d}</span>)}
              {days.map((d, i) => {
                const s = dayShare(habits, data.log, d), note = data.log[d]?.note, planned = onDay(d);
                return <button type="button" key={d} style={{ ...shade(step4(s)), gridColumnStart: i ? undefined : ((parse(first).getDay() + 6) % 7) + 1 }} className={`${s === null ? '' : 'shade'}${s !== null && s >= 0.6 ? ' deep' : ''}${d === now ? ' now' : ''}`} disabled={d > now} onClick={() => onOpenDay(d)}
                  aria-label={`${format(d, { day: 'numeric', month: 'long' })}, ${s === null ? 'nothing marked' : `${percent(s)} done`}${note ? ', has a note' : ''}${planned.length ? `, ${planned.map(p => p.title).join(', ')}` : ''}`}>{i + 1}{note && <i />}{planned.length > 0 && <span className="planned" style={paint(lookOf(planned[0]!).color)} />}</button>;
              })}
            </div>
            <p className="soft">Deeper means more done. A dot means you wrote a note{plans.length > 0 && ', and a line on top that you had a plan'}. Tap a day to open it.</p></div>
            {plans.length > 0 && <div><div className="head"><h2>Plans this month</h2><button type="button" className="link" onClick={onPlans}>See all plans</button></div><ul className="month-plans">{plans.map(p => <li key={p.key}><KindSign look={lookOf(p)} size={14} /><b>{p.title}</b><span className="soft">{dates(p, now, p.time)}</span></li>)}</ul></div>}
            <div><h2>Moods</h2><div className="mood-counts">{moods.map(m => <div key={m.label}><Face mood={m.label} size={34} /><b>{m.n}</b><span>{m.label}</span></div>)}</div></div>
          </section>
          <section className="card stack">
            <div><h2>How close you got to each goal</h2>
              {habits.map(h => ({ h, r: rate(h, data.log, first, last, now) })).filter(x => x.r !== null).sort((a, b) => b.r! - a.r!).map(({ h, r }) => (
                <div className="goal" key={h.id} style={paint(h.key[0]?.color)}><span>{h.name}</span><b>{percent(r)}</b><div><i style={{ width: `${r! * 100}%` }} /></div></div>
              ))}
              {average === null && <p className="soft">Mark some days first.</p>}
            </div>
          </section>
        </div>
      </div>
    </Screen>
  );
}
