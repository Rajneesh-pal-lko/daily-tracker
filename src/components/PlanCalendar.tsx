import { useMemo } from 'react';
import { barsOf, between, weeksOf } from '@/lib/agenda';
import type { Combined } from '@/lib/calendar';
import { plural } from '@/lib/constants';
import { addMonths, format } from '@/lib/dates';
import { lookOf } from './PlanCard';
import { Arrows, paint } from './ui';

/** Lines for plans in one week. What does not fit is counted. */
const LINES = 3;

export function PlanCalendar({ google, now, month, day, onMonth, onDay }: { google: Combined; now: string; month: string; day: string; onMonth: (m: string) => void; onDay: (d: string) => void }) {
  const weeks = useMemo(() => weeksOf(month).map(days => {
    const items = between(google.occasions, google.others, days[0]!, days[6]!);
    return { days, items, bars: barsOf(items, days) };
  }), [google, month]);

  return (
    <>
      <div className="head"><h2 aria-live="polite">{format(`${month}-01`, { month: 'long', year: 'numeric' })}</h2>
        <div className="chips nowrap">{month !== now.slice(0, 7) && <button type="button" className="link" onClick={() => { onMonth(now.slice(0, 7)); onDay(now); }}>Today</button>}<Arrows what="month" onPrev={() => onMonth(addMonths(month, -1))} onNext={() => onMonth(addMonths(month, 1))} atEnd={false} /></div></div>
      <div className="plan-calendar">
        <div className="names" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d}>{d}</span>)}</div>
        {weeks.map(({ days, items, bars }) => (
          <div className="plan-week" key={days[0]}>
            {days.map((d, i) => {
              const n = items.filter(x => x.start <= d && x.end >= d).length, more = bars.filter(b => b.line >= LINES && b.from <= i && b.to >= i).length;
              return <button type="button" key={d} style={{ gridColumn: i + 1 }} className={`${d.slice(0, 7) === month ? '' : 'other'}${d === now ? ' now' : ''}`} aria-pressed={d === day} onClick={() => onDay(d)}
                aria-label={`${format(d, { weekday: 'long', day: 'numeric', month: 'long' })}${n ? `, ${plural(n, 'plan')}` : ''}`}><b>{Number(d.slice(8))}</b>{more > 0 && <small>+{more}</small>}</button>;
            })}
            {bars.filter(b => b.line < LINES).map(b => <span key={b.item.key} aria-hidden="true" className={`bar${b.starts ? ' starts' : ''}${b.ends ? ' ends' : ''}`} style={{ gridColumn: `${b.from + 1} / ${b.to + 2}`, gridRow: b.line + 2, ...paint(lookOf(b.item).color) }}>{b.item.title}</span>)}
          </div>
        ))}
      </div>
    </>
  );
}
