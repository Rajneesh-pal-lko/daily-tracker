import type { Item } from '@/lib/agenda';
import { calendarLink, type Combined } from '@/lib/calendar';
import { format } from '@/lib/dates';
import { countdown, dates, isDone, isTicked, stageOf, tickOccasion, tickTodo, timeLeft, type Kind, type Occasion } from '@/lib/occasions';
import { saveOccasion, sendAgain } from '@/lib/use-tracker';
import { Icon, paint } from './ui';
import { PadButton, PadText } from './Workpad';

/** How each kind of plan looks. The icon says the same as the colour. */
export const LOOKS: Record<Kind, { name: string; many: string; color: string; icon: string }> = {
  trip: { name: 'Trip', many: 'Trips', color: '#4DB2FF', icon: 'M4 8h16v11H4zM9 8V5h6v3M9 8v11M15 8v11' },
  function: { name: 'Function', many: 'Functions', color: '#FF7EB6', icon: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z' },
  birthday: { name: 'Birthday', many: 'Birthdays', color: '#FFC93C', icon: 'M5 20h14v-8H5zM5 16c2.3 1.5 4.7 1.5 7 0 2.3 1.5 4.7 1.5 7 0M12 12V8M12 4.5v.01' },
  task: { name: 'Task', many: 'Tasks', color: '#3CCB7F', icon: 'M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5' },
  other: { name: 'Other', many: 'Other', color: '#A78BFA', icon: 'M6 21V4h12l-2.5 4.5L18 13H6' },
};
export const GOOGLE = { color: '#A9ADB8', icon: 'M4 6h16v14H4zM4 11h16M8 3v4M16 3v4' };
export const lookOf = (item: Item) => (item.plan ? LOOKS[item.plan.kind] : GOOGLE);

export const KindSign = ({ look, size = 18 }: { look: { color: string; icon: string }; size?: number }) => <i className="kind" style={paint(look.color)}><Icon d={look.icon} size={size} /></i>;

/** "Fri 1 to Tue 5 January", or "By Sun 31 January" for something with a last day. */
export const whenOf = (item: Item, now: string) => `${item.plan?.by && !item.plan.done ? 'By ' : ''}${dates(item, now, item.time)}`;

/** Text with the web addresses in it as links. */
export const Linked = ({ text }: { text: string }) => text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)])/).map((t, i) => (i % 2 ? <a className="link" key={i} href={t} target="_blank" rel="noopener noreferrer">{t.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a> : t));

/** One plan, or one event from Google Calendar. */
export function PlanCard({ item, now, google, short, onEdit }: { item: Item; now: string; google?: Combined; /** Only what matters today. */ short?: boolean; onEdit: (o: Occasion) => void }) {
  const { plan: o, event } = item, place = o?.place ?? event?.place, done = !!o && isDone(o, now), stage = o ? stageOf(o, now) : item.start <= now ? 'now' : 'soon';
  const todo = (o?.todo ?? []).map((t, i) => ({ ...t, i, ticked: isTicked(o!, t, now) })).filter(t => !short || !t.ticked || t.done === now);
  return (
    <article className={`card plan${done ? ' finished' : ''}${o ? '' : ' from-google'}`} style={paint(lookOf(item).color)} aria-label={item.title}>
      {o?.kind === 'task' ? <input type="checkbox" className="big-tick" checked={done} aria-label={`${o.name} is done`} onChange={() => saveOccasion(tickOccasion(o, now))} />
        : <div className="plan-day" aria-hidden="true">{format(item.start, { month: 'short' })}<b>{Number(item.start.slice(8))}</b></div>}
      <div className="plan-text">
        <h4>{item.title}</h4>
        <p><KindSign look={lookOf(item)} size={14} />{whenOf(item, now)}{o?.yearly && ', every year'}</p>
        {place && <p>{place}</p>}
        {o?.note && !short && <p className="plan-note"><Linked text={o.note} /></p>}
        {!o && <p className="soft">From Google Calendar</p>}
      </div>
      <div className="plan-side"><span className="pill" data-stage={stage}>{done ? 'Done' : o ? timeLeft(o, item, now) : countdown(item, now)}</span>
        {o && <button type="button" className="link" aria-label={`Edit ${o.name}`} onClick={() => onEdit(o)}>Edit</button>}</div>
      {o && todo.length > 0 && <div className="steps">{todo.map(t => <label key={t.i}><input type="checkbox" checked={t.ticked} onChange={() => saveOccasion(tickTodo(o, t.i, now))} /><span>{t.text}</span></label>)}</div>}
      {o && !short && <PadText id={o.id} />}
      {o && (!short || google) && <div className="wish-foot">{!short && <PadButton id={o.id} name={o.name} />}{google && stage !== 'over' && !done && <InGoogle plan={o} google={google} />}</div>}
    </article>
  );
}

export function InGoogle({ plan, google }: { plan: Occasion; google: Combined }) {
  const state = google.inGoogle.get(plan.id);
  if (state === 'yes') return <p className="soft in-google"><Icon d="M5 12.5l4.5 4.5L19 7.5" size={16} />In Google Calendar</p>;
  if (state === 'no') return <p className="soft in-google">Not in Google Calendar. <button type="button" className="link" onClick={() => sendAgain(plan)}>Add it now</button></p>;
  return <p className="in-google"><a className="link" href={calendarLink(plan, location.href)} target="_blank" rel="noopener">Add to Google Calendar</a></p>;
}
