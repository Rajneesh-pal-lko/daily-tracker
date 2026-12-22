import { useState } from 'react';
import { GREY, MOODS, percent, plural } from '@/lib/constants';
import { MONTHS, addMonths, daysInMonth, format, parse } from '@/lib/dates';
import { averageRate, mark, patterns, rate } from '@/lib/stats';
import type { TrackerData } from '@/lib/types';
import { Arrows, Screen, paint } from './ui';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const range = (month: string) => { const d = parse(`${month}-01`), n = daysInMonth(d.getFullYear(), d.getMonth()); return { first: `${month}-01`, last: `${month}-${n}`, n }; };

export function Progress({ data, now, onOpenDay }: { data: TrackerData; now: string; onOpenDay: (d: string) => void }) {
  const [month, setMonth] = useState(now.slice(0, 7));
  const { first, last, n } = range(month);
  const days = Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const habits = data.habits.filter(h => !h.archived);
  const results = habits.flatMap(habit => { const r = rate(habit, data.log, first, last, now); return r === null ? [] : [{ habit, r }]; }).sort((a, b) => b.r - a.r);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5)).map(m => ({ m, r: averageRate(habits, data.log, range(m).first, range(m).last, now) }));
  const current = months[5]!.r, before = months[4]!.r;
  const found = patterns(habits, data.log, now);
  const change = current !== null && before !== null ? Math.round((current - before) * 100) : null;

  const cell = (name: string, d: string, label?: string, color?: string) => {
    const text = `${name}, ${format(d, { day: 'numeric', month: 'short' })}: ${label || 'blank'}`;
    return <td key={d}><button type="button" className={color ? 'on' : undefined} style={paint(color)} title={text} aria-label={text} disabled={d > now} onClick={() => onOpenDay(d)} /></td>;
  };

  return (
    <Screen title={current === null ? 'Nothing to count yet' : `${percent(current)} of your goals`}
      text={`${format(first, { month: 'long', year: 'numeric' })}${change === null ? '' : change > 0 ? `, up ${plural(change, 'point')} on the month before` : change < 0 ? `, ${plural(-change, 'point')} below the month before` : ', level with the month before'}.`}
      controls={<Arrows what="month" onPrev={() => setMonth(m => addMonths(m, -1))} onNext={() => setMonth(m => addMonths(m, 1))} atEnd={month >= now.slice(0, 7)} />}>
      <div className="stack">
        <div className="cols even">
          <section className="card"><h2>Each goal this month</h2>
            {results.map(({ habit, r }) => <div className="goal" key={habit.id}><span>{habit.name}</span><b>{percent(r)}</b><div><i style={{ width: `${r * 100}%` }} /></div></div>)}
            {!results.length && <p className="soft">Mark some days first.</p>}
          </section>
          <section className="card stack"><h2>Month by month</h2>
            <div className="months">{months.map(({ m, r }) => <button type="button" key={m} aria-pressed={m === month} onClick={() => setMonth(m)} aria-label={`${format(`${m}-01`, { month: 'long', year: 'numeric' })}: ${percent(r)}`}><b>{r === null ? '' : percent(r)}</b><i style={{ height: `${(r ?? 0) * 100}px` }} /><span>{MONTHS[Number(m.slice(5)) - 1]}</span></button>)}</div>
            <div><h3>What we noticed</h3>
              {found.weekdays && <p>You do best on {WEEKDAYS[found.weekdays.best.day]} ({percent(found.weekdays.best.share)}). {WEEKDAYS[found.weekdays.worst.day]} are hardest ({percent(found.weekdays.worst.share)}).</p>}
              {found.mood && <p>On good days you did {percent(found.mood.good)} of your habits. On low days, {percent(found.mood.bad)}.</p>}
              {!found.weekdays && !found.mood && <p className="soft">After a few weeks of marking days, your best weekdays and the link with your mood show here.</p>}
              {(found.weekdays || found.mood) && <p className="soft">From the last 90 days.</p>}
            </div>
          </section>
        </div>
        <section className="card"><h2>Every habit, every day</h2>
          <div className="scroll"><table>
            <thead><tr><th>Habit</th>{days.map((d, i) => <th key={d}>{i + 1}</th>)}</tr></thead>
            <tbody>
              {habits.map(h => <tr key={h.id}><th>{h.name}</th>{days.map(d => { const k = mark(h, data.log, d); return cell(h.name, d, k?.label, k?.color); })}</tr>)}
              <tr><th>Mood</th>{days.map(d => { const m = data.log[d]?.mood; return cell('Mood', d, m, m ? MOODS.find(x => x.label === m)?.color ?? GREY : undefined); })}</tr>
            </tbody>
          </table></div>
        </section>
      </div>
    </Screen>
  );
}
