import { useState } from 'react';
import { ahead, between, groups } from '@/lib/agenda';
import type { Combined } from '@/lib/calendar';
import { format } from '@/lib/dates';
import { KINDS, countdown, nights, type Kind, type Occasion } from '@/lib/occasions';
import { KindSign, LOOKS, PlanCard, lookOf } from './PlanCard';
import { PlanCalendar } from './PlanCalendar';
import { Icon, Screen, paint } from './ui';

const PLUS = 'M12 5v14M5 12h14';
/** Big numbers at the top of the screen. */
const TILES = 4;

export function Plans({ google, now, canConnect, onConnect, onAdd, onEdit }: {
  google: Combined; now: string; /** The script in the sheet does not know Google Calendar yet. */ canConnect: boolean; onConnect: () => void; onAdd: (date?: string, kind?: Kind) => void; onEdit: (o: Occasion) => void;
}) {
  const [show, setShow] = useState<Kind | 'all'>('all');
  const [month, setMonth] = useState(now.slice(0, 7));
  const [day, setDay] = useState(now);
  const { next, over } = ahead(google.occasions, google.others, now);
  const count = next.filter(i => i.plan && i.plan.kind !== 'task').slice(0, TILES), first = next.find(i => i.plan && i.end >= now);
  const kinds = KINDS.filter(k => google.occasions.some(o => o.kind === k)), wanted = next.filter(i => show === 'all' || i.plan?.kind === show);
  const today = between(google.occasions, google.others, day, day);
  const pick = (d: string) => { setDay(d); setMonth(d.slice(0, 7)); };

  return (
    <Screen title="Plans" text={first ? `Next: ${first.title}, ${countdown(first, now).replace(/^(To|Day)/, m => m.toLowerCase())}.` : 'Trips, functions, birthdays and tasks for a date.'}
      controls={<button type="button" className="btn plant-btn" onClick={() => onAdd()}><Icon d={PLUS} size={20} />Add a plan</button>}
      band={<>
        {count.length > 0 && <div className="counts">{count.map(i => {
          const to = nights({ start: now, end: i.start });
          return <button type="button" key={i.key} style={paint(lookOf(i).color)} onClick={() => onEdit(i.plan!)} aria-label={`${i.title}, ${countdown(i, now)}. Edit`}>
            <KindSign look={lookOf(i)} /><b>{to > 0 ? to : i.end > i.start ? 1 - to : 'Today'}</b><span>{to > 0 ? (to === 1 ? 'day to' : 'days to') : i.end > i.start ? `day of ${nights(i) + 1} of` : 'is'}</span><strong>{i.title}</strong></button>;
        })}</div>}
        {kinds.length > 1 && <div className="picker" role="group" aria-label="Show plans">{(['all', ...kinds] as const).map(k => <button type="button" key={k} aria-pressed={show === k} onClick={() => setShow(k)}>{k === 'all' ? 'Everything' : LOOKS[k].many}</button>)}</div>}
      </>}>
      {!google.occasions.length && <section className="kind-start" aria-label="Start with">{KINDS.filter(k => k !== 'other').map(k => (
        <button type="button" key={k} className="card" onClick={() => onAdd(undefined, k)}><KindSign look={LOOKS[k]} size={26} /><b>{LOOKS[k].name}</b><span className="soft">{ABOUT[k]}</span></button>))}</section>}
      <div className="cols plans">
        <section className="card stack" aria-label="Calendar">
          <div><PlanCalendar google={google} now={now} month={month} day={day} onMonth={setMonth} onDay={pick} /></div>
          <div className="this-day"><div className="head"><h3>{format(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h3><button type="button" className="btn alt" onClick={() => onAdd(day)}>Add a plan for this day</button></div>
            {today.length ? <ul>{today.map(i => <li key={i.key}><KindSign look={lookOf(i)} size={14} />{i.plan ? <button type="button" className="link" onClick={() => onEdit(i.plan!)}>{i.title}</button> : i.title}</li>)}</ul> : <p className="soft">Nothing planned.</p>}</div>
        </section>
        <div className="stack">
          {canConnect && google.occasions.length > 0 && <div className="nudge"><span>Google Calendar can remind you by itself.</span><button type="button" className="link" onClick={onConnect}>Connect it</button></div>}
          {groups(wanted, now).map(g => <section key={g.name} aria-label={g.name}><h3>{g.name}</h3><div className="plan-list">{g.items.map(i => <PlanCard key={i.key} item={i} now={now} google={google} onEdit={onEdit} />)}</div></section>)}
          {!wanted.length && <p className="none">Nothing planned yet. What are you looking forward to?</p>}
          {over.length > 0 && show === 'all' && <details><summary>Earlier ({over.length})</summary><div className="plan-list">{over.slice(0, 50).map(i => <PlanCard key={i.key} item={i} now={now} onEdit={onEdit} />)}</div></details>}
        </div>
      </div>
    </Screen>
  );
}

const ABOUT: Record<Kind, string> = { trip: 'Dates, tickets, a packing list', function: 'A wedding, a festival, a party', birthday: 'Comes back every year', task: 'One thing to do on a date', other: '' };
