import { percent, plural } from '@/lib/constants';
import { MONTHS, addMonths, format, monthDays } from '@/lib/dates';
import { averageRate, patterns, rate, streak } from '@/lib/stats';
import type { TrackerData } from '@/lib/types';
import { Screen, paint } from './ui';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

export function Progress({ data, now }: { data: TrackerData; now: string }) {
  const habits = data.habits.filter(h => !h.archived);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(now.slice(0, 7), i - 11)).map(m => { const d = monthDays(m); return { m, r: averageRate(habits, data.log, d[0]!, d[d.length - 1]!, now) }; });
  const marked = months.filter(x => x.r !== null), best = marked.reduce((a, b) => (b.r! > a.r! ? b : a), marked[0] ?? months[11]!);
  const { weekdays, mood } = patterns(habits, data.log, now);
  const ranked = weekdays && [...weekdays].sort((a, b) => b.share - a.share);
  const from = `${addMonths(now.slice(0, 7), -11)}-01`;

  return (
    <Screen title={best.r === null ? 'Nothing to count yet' : marked.length > 1 ? `${format(`${best.m}-01`, { month: 'long' })} was your best month` : 'Your first month is under way'}
      text={best.r === null ? 'Mark a few days and your progress shows here.' : `You reached ${percent(best.r)} of your goals${marked.length > 1 ? ' then' : ' so far'}.`}>
      <div className="stack">
        <section className="card"><h2>Goals reached, month by month</h2>
          <div className="bars">{months.map(({ m, r }) => <div key={m} className={m === best.m && r !== null ? 'top' : undefined}><b>{r === null ? '' : percent(r)}</b><i style={{ height: `${(r ?? 0) * 180}px` }} /><span>{MONTHS[Number(m.slice(5)) - 1]}</span></div>)}</div>
        </section>
        <div className="cols even">
          <section className="card"><h2>{ranked ? `${WEEKDAYS[ranked[0]!.day]} go best, ${WEEKDAYS[ranked[6]!.day]} are hardest` : 'Your week'}</h2>
            {weekdays ? <div className="days">{[1, 2, 3, 4, 5, 6, 0].map(i => weekdays[i]!).map(w => <div className="goal" key={w.day}><span>{WEEKDAYS[w.day]}</span><b>{percent(w.share)}</b><div><i style={{ width: `${w.share * 100}%` }} /></div></div>)}</div>
              : <p className="soft">After five weeks of marking days, you see here which weekdays go well.</p>}
            {mood && <p className="note">On good days you did {percent(mood.good)} of your habits. On low days, {percent(mood.bad)}.</p>}
            {weekdays && <p className="soft">From the last 90 days.</p>}
          </section>
          <section className="card"><h2>Habit by habit</h2>
            {habits.map(h => { const s = streak(h, data.log, now); return (
              <div className="line" key={h.id}><div className="named" style={paint(h.key[0]?.color)}><h3>{h.name}</h3><span className="soft">{plural(s.run, s.unit)} in a row, best {s.best}</span></div><b className="big">{percent(rate(h, data.log, from, now, now))}</b></div>
            ); })}
            <p className="soft">Share of your goal over the last 12 months.</p>
          </section>
        </div>
      </div>
    </Screen>
  );
}
