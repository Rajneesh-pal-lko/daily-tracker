import { useState } from 'react';
import type { Item } from '@/lib/agenda';
import type { Combined } from '@/lib/calendar';
import { format } from '@/lib/dates';
import { flowerOf, type Planting } from '@/lib/garden';
import { countdown, current, dates, stageOf, timeLeft, type Occasion } from '@/lib/occasions';
import { numberOf } from '@/lib/species';
import { saveWish } from '@/lib/use-tracker';
import { likelyGrowth, tickStep, tickWish, type GrownAs, type Wish, type WishKind } from '@/lib/wishes';
import type { Notify } from './App';
import { InGoogle, KindSign, LOOKS, Linked, whenOf } from './PlanCard';
import { PlantArt } from './plants/PlantArt';
import { Icon, paint } from './ui';
import { PadButton, PadText } from './Workpad';

/** How each kind looks. The icon says the same as the colour. */
export const WISH_LOOKS: Record<WishKind, { name: string; to: string; color: string; icon: string; ideas: string[] }> = {
  learn: { name: 'Learn', to: 'To learn', color: '#A78BFA', icon: 'M12 7c-2-2-5-2.5-8-2v13c3-.5 6 0 8 2 2-2 5-2.5 8-2V5c-3-.5-6 0-8 2zM12 7v13', ideas: ['Finish an online course', 'Learn to cook biryani', 'Build a small website'] },
  do: { name: 'Do', to: 'To do', color: '#3CCB7F', icon: 'M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5', ideas: ['15 minute workout', 'Sort old photos', 'Update my CV'] },
  get: { name: 'Get', to: 'To get', color: '#FF9F2E', icon: 'M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1', ideas: ['New running shoes', 'A better desk chair', 'A library card'] },
  visit: { name: 'Visit', to: 'To visit', color: '#4DB2FF', icon: 'M12 21c4-4.5 6.5-7.8 6.5-11a6.5 6.5 0 0 0-13 0c0 3.2 2.5 6.5 6.5 11zM12 10v.01', ideas: ['See the mountains', 'A weekend by the sea', 'The new museum'] },
};

const GROWS: Record<GrownAs, { name: string; about: string; icon: string }> = {
  goal: { name: 'A goal', about: 'With steps and an end date. It grows as a tree.', icon: 'M12 21v-9M12 14c0-5-3-7-8-7 0 5 3 7 8 7zM12 12c0-5 3-8 8-8 0 5-3 8-8 8z' },
  habit: { name: 'A habit', about: 'Something I do again and again.', icon: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01' },
  plan: { name: 'A plan', about: 'A trip or an event, with its days.', icon: LOOKS.other.icon },
};

/** Something on the Next list. With a date, `item` is how it stands on the calendar. */
export function WishCard({ wish: w, item, now, google, onEdit, onStart, notify }: { wish: Wish; item?: Item; now: string; google?: Combined; onEdit: () => void; onStart: (as: GrownAs) => void; notify: Notify }) {
  const [open, setOpen] = useState(false);
  const look = WISH_LOOKS[w.kind], first = likelyGrowth(w), done = !!w.done;
  const ways = [first, ...(['goal', 'habit', 'plan'] as const).filter(g => g !== first)];
  const tick = () => { saveWish(tickWish(w, now)); if (!done) notify(`Done: ${w.name}`, () => saveWish(w)); };

  return (
    <article className={`card plan wish${done ? ' finished' : ''}`} style={paint(look.color)} aria-label={w.name}>
      <input type="checkbox" className="big-tick" checked={done} aria-label={`${w.name} is done`} onChange={tick} />
      <div className="plan-text">
        <h4>{w.name}</h4>
        <p><KindSign look={look} size={14} />{look.to}{done ? `, done on ${dates({ start: w.done!, end: w.done! }, now)}` : item && `, ${whenOf(item, now).replace(/^By/, 'by')}`}</p>
        {w.note && <p className="plan-note"><Linked text={w.note} /></p>}
      </div>
      <div className="plan-side">{item?.plan && <span className="pill" data-stage={stageOf(item.plan, now)}>{timeLeft(item.plan, item, now)}</span>}</div>
      {w.todo.length > 0 && !done && <div className="steps">{w.todo.map((t, i) => <label key={i}><input type="checkbox" checked={!!t.done} onChange={() => saveWish(tickStep(w, i, now))} /><span>{t.text}</span></label>)}</div>}
      <PadText id={w.id} />
      {!done && <div className="wish-foot"><button type="button" className="btn alt" aria-expanded={open} aria-label={`Start ${w.name}`} onClick={() => setOpen(!open)}>Start it</button><button type="button" className="link" aria-label={`Edit ${w.name}`} onClick={onEdit}>{w.date ? 'Edit' : 'Edit or set a date'}</button><PadButton id={w.id} name={w.name} />
        {item?.plan && google && <InGoogle plan={item.plan} google={google} />}
        <button type="button" className="star" aria-pressed={!!w.first} aria-label={`Do ${w.name} first`} title="Do this first" onClick={() => saveWish({ ...w, first: !w.first })}><Icon d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z" size={22} /></button></div>}
      {open && !done && <div className="ways" role="group" aria-label={`Start ${w.name} as`}>{ways.map(g => (
        <button type="button" key={g} className={g === first ? 'likely' : undefined} onClick={() => { setOpen(false); onStart(g); }}><Icon d={GROWS[g].icon} size={22} /><span><b>{GROWS[g].name}</b>{GROWS[g].about}</span></button>))}</div>}
    </article>
  );
}

/** Something that became a goal, a habit or a plan, and how that is going. */
export function StartedCard({ wish: w, plant, plan, streak, now, onOpen, notify }: { wish: Wish; plant?: Planting; plan?: Occasion; /** For a habit: "5 days in a row". */ streak?: string; now: string; onOpen: () => void; notify: Notify }) {
  const name = plant?.name ?? plan?.name ?? w.name, share = plant?.goal ? plant.grown.at(-1) ?? 0 : null, day = plan && current(plan, now);
  const tick = () => { saveWish(tickWish(w, now)); notify(`Done: ${name}`, () => saveWish(w)); };
  return (
    <article className="card plan wish started" style={paint(WISH_LOOKS[w.kind].color)} aria-label={name}>
      {plant ? <PlantArt plant={plant.plant} grown={plant.grown} flowers={plant.flowers} flower={flowerOf(plant.plant)} seed={numberOf(plant.id)} width={64} />
        : <div className="plan-day" aria-hidden="true">{format(day!.start, { month: 'short' })}<b>{Number(day!.start.slice(8))}</b></div>}
      <div className="plan-text">
        <h4>{name}</h4>
        <p>{plant?.goal ? `A goal now, ${Math.round((share ?? 0) * 100)}% grown` : plant ? `A habit now, ${streak || plant.text.toLowerCase()}` : `Planned for ${dates(day!, now)}`}</p>
        {share !== null && <div className="meter"><i style={{ width: `${share * 100}%` }} /></div>}
      </div>
      <div className="plan-side">{day && <span className="pill">{countdown(day, now)}</span>}</div>
      <PadText id={w.id} />
      <div className="wish-foot"><button type="button" className="link" aria-label={`Open ${name}`} onClick={onOpen}>Open the {w.grew!.as}</button><PadButton id={w.id} name={name} /><button type="button" className="link" aria-label={`${name} is finished`} onClick={tick}>Mark as finished</button></div>
    </article>
  );
}
