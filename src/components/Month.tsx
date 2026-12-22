import { useState } from 'react';
import { GREY, MOODS, percent } from '@/lib/constants';
import { addMonths, daysInMonth, format, parse } from '@/lib/dates';
import { mark, rate } from '@/lib/stats';
import type { TrackerData } from '@/lib/types';
import { Hero, Screen, Stepper } from './ui';

export function Month({ data, now, onOpenDay }: { data: TrackerData; now: string; onOpenDay: (d: string) => void }) {
  const [month, setMonth] = useState(now.slice(0, 7));
  const first = `${month}-01`, start = parse(first);
  const days = Array.from({ length: daysInMonth(start.getFullYear(), start.getMonth()) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const habits = data.habits.filter(h => !h.archived);
  const results = habits.flatMap(habit => { const r = rate(habit, data.log, first, days[days.length - 1]!, now); return r === null ? [] : [{ habit, r }]; }).sort((a, b) => b.r - a.r);
  const average = results.length ? results.reduce((s, x) => s + x.r, 0) / results.length : null;

  const cell = (name: string, d: string, label?: string, color?: string) => {
    const text = `${name}, ${format(d, { day: 'numeric', month: 'short' })}: ${label || 'blank'}`;
    return <td className="hd" key={d}><button type="button" className="cell" style={{ background: color }} title={text} aria-label={text} disabled={d > now} onClick={() => onOpenDay(d)} /></td>;
  };

  return (
    <Screen hero={<Hero title={format(first, { month: 'long', year: 'numeric' })} text={average === null ? 'Nothing to count yet.' : `You did ${percent(average)} of what you planned.`}
      controls={<Stepper what="month" onPrev={() => setMonth(m => addMonths(m, -1))} onNext={() => setMonth(m => addMonths(m, 1))} atEnd={month >= now.slice(0, 7)} />} />}>
      <div className="stack">
        <section className="card">
          <h2>Every habit, every day</h2><p className="soft">Tap a square to open that day.</p>
          <div className="scroll"><table className="mt">
            <thead><tr><th className="n">Habit</th>{days.map((d, i) => <th key={d}>{i + 1}</th>)}</tr></thead>
            <tbody>
              {habits.map(h => <tr key={h.id}><th className="n">{h.name}</th>{days.map(d => { const k = mark(h, data.log, d); return cell(h.name, d, k?.label, k?.color); })}</tr>)}
              <tr><th className="n">Mood</th>{days.map(d => { const m = data.log[d]?.mood; return cell('Mood', d, m, m && (MOODS.find(x => x.label === m)?.color ?? GREY)); })}</tr>
            </tbody>
          </table></div>
        </section>
        <section className="card">
          <h2>How close you got to each goal</h2>
          {results.length ? results.map(({ habit, r }) => <div className="res" key={habit.id}><span>{habit.name}</span><div className="bar-track"><i style={{ width: `${r * 100}%` }} /></div><b>{percent(r)}</b></div>) : <p className="soft">Mark some days first.</p>}
        </section>
      </div>
    </Screen>
  );
}
