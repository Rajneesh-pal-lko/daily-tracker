import { useState } from 'react';
import { IDEAS, MOODS, newHabit, percent, plural } from '@/lib/constants';
import { ahead, between } from '@/lib/agenda';
import type { Combined } from '@/lib/calendar';
import { addDays, format, monday, parse } from '@/lib/dates';
import { flowerOf, habitGrowth, joined, news, plantsOf } from '@/lib/garden';
import { allRounds, standing } from '@/lib/growth';
import { isDaily, type View } from '@/lib/plan';
import { isOver } from '@/lib/rounds';
import { numberOf } from '@/lib/species';
import { dayShare, isMissed, mark, periodOf, soFar, standingOf, streak } from '@/lib/stats';
import { dates, type Occasion } from '@/lib/occasions';
import type { Habit, KeyColor } from '@/lib/types';
import { saveWish, tracker } from '@/lib/use-tracker';
import { byTurn, isOpen, tickWish } from '@/lib/wishes';
import type { Notify } from './App';
import { GardenStrip } from './Garden';
import { Drop, Steps } from './GoalCard';
import { KindSign, PlanCard } from './PlanCard';
import { PlantArt } from './plants/PlantArt';
import { QuickAdd } from './QuickAdd';
import { Tasks } from './Tasks';
import { WISH_LOOKS } from './WishCard';
import { Arrows, Chip, Face, Icon, Mark, Screen, Sign, paint, wordOf } from './ui';

/** Plans up to this many days away show on Today. */
const SOON = 14;

export function Today({ data, now, date, onDate, onAdd, onManage, onGoals, onGarden, google, onPlans, onEditPlan, onAddTask, onNext, notify }: {
  data: View; now: string; date: string; onDate: (d: string) => void; onAdd: () => void; onManage: () => void; onGoals: () => void; onGarden: () => void; google: Combined; onPlans: () => void; onEditPlan: (o: Occasion) => void; onAddTask: (name: string, day: string) => void; onNext: () => void; notify: Notify;
}) {
  const [watered, setWatered] = useState<{ id: string; n: number } | null>(null);
  const all = data.habits.filter(h => !h.archived), day = data.log[date];
  /* A habit that starts later waits under the others, unless it was already done on this day. */
  const waiting = all.filter(h => h.start > now && !day?.v[h.id]), habits = all.filter(h => !waiting.includes(h));
  const yesterday = addDays(now, -1);
  const marked = habits.filter(h => day?.v[h.id]).length;
  const missing = habits.filter(h => isDaily(h) && h.start < now && !data.log[yesterday]?.v[h.id]).length;
  /* Weeks and months that ended yesterday below their number: today is the last day to fill them in. */
  const ended = habits.filter(h => { const days = periodOf(h, yesterday); return !isDaily(h) && days[0]! >= h.start && days.at(-1) === yesterday && !standingOf(h, data.log, days).reached; });
  const title = date === now ? 'Today' : date === yesterday ? 'Yesterday' : format(date, { weekday: 'long' });
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday(date), i));
  const soon = data.plan.goals.filter(g => (g.period === 'day' || g.period === 'week') && g.start <= now && !isOver(g, now)).map(goal => ({ goal, r: allRounds(goal, data.habits, data.log, now) }));

  /* What is on this day comes before the habits, and the next days after them. Tasks have a list of their own, with those that are late on top. */
  const { next } = ahead(google.occasions, google.others, now), late = next.filter(i => i.plan && i.end < now);
  const isTask = (i: (typeof next)[number]) => i.plan?.kind === 'task', here = date === now ? [...late, ...between(google.occasions, google.others, now, now)] : between(google.occasions, google.others, date, date), onDay = here.filter(i => !isTask(i)), tasks = here.filter(isTask);
  const later = next.filter(i => i.start > now && i.start <= addDays(now, SOON)), coming = later.filter(i => !isTask(i)).slice(0, 4), tasksLater = later.filter(isTask);
  const open = data.wishes.filter(isOpen), shown = new Set([...here, ...coming, ...tasksLater].map(i => i.plan?.id)), first = open.filter(w => w.first && !shown.has(w.id)).sort(byTurn).slice(0, 3);
  const card = (i: (typeof next)[number]) => <PlanCard key={i.key} item={i} now={now} short onEdit={onEditPlan} />;

  if (!all.length) return <Screen title="What do you want to track?" text="Pick two or three to start. Small and steady works best, and you can add more any time."><FirstHabits onAdd={onAdd} /></Screen>;

  /** A linked habit that was just done waters its goals: say how far they have grown. */
  function done(h: Habit, k: KeyColor | undefined) {
    if (k?.kind !== 'done' && k?.kind !== 'partly') return;
    setWatered(w => ({ id: h.id, n: (w?.n ?? 0) + 1 }));
    const goals = data.plan.goals.filter(g => g.habits.includes(h.id) && date >= g.start && !isOver(g, now));
    const log = { ...data.log, [date]: { ...day, v: { ...day?.v, [h.id]: k.label } } };
    const before = habitGrowth(h, data.log, now).days, { days } = habitGrowth(h, log, now), join = days > before && joined(days) ? news(days, flowerOf(plantsOf(all).get(h.id)!)) : '';
    const text = [goals.length && `Watered: ${goals.map(g => `${g.name}, ${percent(allRounds(g, data.habits, log, now).now.grown)} grown`).join('; ')}`, join].filter(Boolean).join('. ');
    if (text) notify(text);
  }

  return (
    <Screen title={title}
      text={<>{format(date, { weekday: date === now || date === yesterday ? 'long' : undefined, day: 'numeric', month: 'long', year: 'numeric' })}{date !== now && <> · <button type="button" className="link" onClick={() => onDate(now)}>Back to today</button></>}</>}
      controls={<Arrows what="week" onPrev={() => onDate(addDays(date, -7))} onNext={() => onDate(addDays(date, 7) > now ? now : addDays(date, 7))} atEnd={monday(date) >= monday(now)} />}
      band={<div className="week">{days.map(d => {
        const share = dayShare(habits, data.log, d);
        return (
          <button type="button" key={d} aria-pressed={d === date} disabled={d > now} onClick={() => onDate(d)}
            aria-label={`${format(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${share === null ? 'nothing marked' : `${Math.round(share * 100)}% done`}`}>
            <span>{format(d, { weekday: 'short' })}</span><b>{parse(d).getDate()}</b><i><i style={{ width: `${(share ?? 0) * 100}%` }} /></i>
          </button>
        );
      })}</div>}>
      <div className="stack">
        {date === now && missing > 0 && <div className="nudge"><span>{missing === 1 ? 'One square is' : `${missing} squares are`} still blank from yesterday. Tomorrow {missing === 1 ? 'it counts' : 'they count'} as not done.</span><button type="button" className="link" onClick={() => onDate(yesterday)}>Fill in yesterday</button></div>}
        {date === now && ended.length > 0 && <div className="nudge"><span>{ended.map(h => `${h.name}: ${standingOf(h, data.log, periodOf(h, yesterday)).done} of ${h.monthly ?? h.goal} last ${h.monthly ? 'month' : 'week'}`).join('. ')}. Tomorrow {ended.length === 1 ? 'that counts' : 'those count'} as not done.</span><button type="button" className="link" onClick={() => onDate(yesterday)}>Fill in what you forgot</button></div>}
        {onDay.length > 0 && <section aria-label="Plans for this day"><div className="head"><h2>{date === now ? 'Plans for today' : 'Plans for this day'}</h2><button type="button" className="link" onClick={onPlans}>See all plans</button></div><div className="plan-list wide">{onDay.map(card)}</div></section>}
        <Tasks items={tasks} later={date === now ? tasksLater : []} date={date} now={now} onEdit={onEditPlan} onMore={onAddTask} onAll={onPlans} notify={notify} />
        <section aria-label="Habits">
          <div className="head"><h2>{!habits.length ? 'Nothing to colour in yet' : marked === habits.length ? 'All coloured in. Well done.' : `${marked} of ${habits.length} coloured in`}</h2><button type="button" className="link" onClick={onManage}>Edit habits</button></div>
          <div className="tiles">
            {habits.map(h => <Tile key={h.id + date} habit={h} data={data} now={now} date={date} onDone={k => done(h, k)} />)}
            <button type="button" className="add" onClick={onAdd}><Icon d="M12 5v14M5 12h14" size={26} />Add a habit</button>
          </div>
          {waiting.length > 0 && <p className="soft waiting">Starting later: {waiting.map(h => `${h.name} on ${dates({ start: h.start, end: h.start }, now)}`).join('; ')}.</p>}
        </section>
        {date === now && coming.length > 0 && <section aria-label="Coming up"><div className="head"><h2>Coming up</h2><button type="button" className="link" onClick={onPlans}>See all plans</button></div><div className="plan-list wide">{coming.map(card)}</div></section>}
        {date === now && soon.length > 0 && <section aria-label="Goals"><div className="head"><h2>Goals for today and this week</h2><button type="button" className="link" onClick={onGoals}>See all goals</button></div>
          <div className="soon">{soon.map(({ goal, r }) => (
            <article className="card" key={goal.id} aria-label={goal.name}>
              <PlantArt plant={goal.plant} grown={[r.now.grown]} seed={numberOf(goal.id)} width={76} />
              <div><h3>{goal.name}</h3><p className="soft">{standing(r.goal, r.now, now)}</p><div className="meter"><i style={{ width: percent(r.now.grown) }} /></div></div>
              {goal.steps.length > 0 && <Steps goal={goal} round={r.goal} now={now} />}
            </article>
          ))}</div></section>}
        {date === now && <section className="card next-up" aria-label="What’s next"><div className="head"><h2>What’s next</h2><button type="button" className="link" onClick={onNext}>{open.length ? `See the list (${open.length})` : 'Open the list'}</button></div>
          {first.length > 0 && <div className="steps">{first.map(w => <label key={w.id}><input type="checkbox" checked={false} onChange={() => { saveWish(tickWish(w, now)); notify(`Done: ${w.name}`, () => saveWish(w)); }} /><KindSign look={WISH_LOOKS[w.kind]} size={14} /><span>{w.name}</span></label>)}</div>}
          <QuickAdd now={now} notify={notify} /></section>}
        <section aria-label="Your garden"><div className="head"><h2>Your garden</h2><button type="button" className="link" onClick={onGarden}>Walk through it</button></div><GardenStrip data={data} now={now} onOpen={onGarden} watered={watered} /></section>
        <section className="card day">
          <div><h2>How was the day?</h2>
            <div className="moods" role="group" aria-label="Mood">{MOODS.map(m => {
              const on = day?.mood === m.label;
              return <button type="button" key={m.label} aria-pressed={on} onClick={() => tracker.change({ t: 'day', date, field: 'mood', v: on ? '' : m.label })}><Face mood={m.label} size={44} />{m.label}</button>;
            })}</div></div>
          <div><label htmlFor="note">One line about it</label>
            <textarea id="note" maxLength={5000} value={day?.note ?? ''} placeholder="What went well? What got in the way?"
              onChange={e => tracker.change({ t: 'day', date, field: 'note', v: e.target.value }, 1200)} /></div>
        </section>
      </div>
    </Screen>
  );
}

/** Tap anywhere on the tile to colour it in. The other colours of the key open from the dots. */
function Tile({ habit: h, data, now, date, onDone }: { habit: Habit; data: View; now: string; date: string; onDone: (k: KeyColor | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const [tapped, setTapped] = useState(false); // only a tap plays the colour flooding in, not opening the page
  /* A missed week or month is said in words, since it is not about this one day. */
  const found = mark(h, data.log, date), current = found?.auto === 'week' || found?.auto === 'month' ? null : found, main = h.key[0]!;
  const marked = !!current && !current.auto; // a day left empty is still one tap away from done
  const s = streak(h, data.log, now), waters = data.plan.goals.some(g => g.habits.includes(h.id));
  const set = (v: string) => { setTapped(true); tracker.change({ t: 'set', date, id: h.id, v }); onDone(h.key.find(k => k.label === v)); };

  return (
    <article className={`tile${current ? ' on' : ''}${open ? ' open' : ''}${tapped ? ' tapped' : ''}`} aria-label={h.name} style={paint((current ?? main).color)}>
      <button type="button" className="tap" aria-pressed={marked} onClick={() => set(marked ? '' : main.label)}
        aria-label={marked ? `${h.name}: ${current.label}. Clear` : `Mark ${h.name}: ${main.label}`} />
      <div className="tile-text">
        {current && <i className="flood" key={current.label} />}
        <h3>{h.name}{waters && <Drop />}</h3>
        <p>{current ? wordOf(current) : `${soFar(h, data.log, date) || 'Every day'}${isMissed(h, data.log, periodOf(h, date), now) ? ', not done' : ''}`}</p>
        <div className="tile-foot">
          <span>{s.run > 1 ? `${plural(s.run, s.unit)} in a row` : ' '}</span>
          <span className="recent" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map(d => <Mark key={d} mark={mark(h, data.log, d)} />)}</span>
        </div>
        <span className="check">{current ? <Sign mark={current} size={26} /> : null}</span>
      </div>
      <button type="button" className="more" aria-label={`Other choices for ${h.name}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon d="M6 12h.01M12 12h.01M18 12h.01" /></button>
      {open && <div className="chips choices" role="group" aria-label={`Choices for ${h.name}`}>{h.key.map(k => {
        const on = marked && current.label === k.label;
        return <Chip key={k.label} color={k.color} pressed={on} onClick={() => { set(on ? '' : k.label); setOpen(false); }}><Mark mark={k} />{k.label}</Chip>;
      })}</div>}
    </article>
  );
}

function FirstHabits({ onAdd }: { onAdd: () => void }) {
  const [picks, setPicks] = useState<string[]>([]);
  const toggle = (i: string) => setPicks(p => (p.includes(i) ? p.filter(x => x !== i) : [...p, i]));
  const start = () => picks.forEach(name => tracker.change({ t: 'habit', habit: newHabit(name) }, 50));
  return (
    <div className="stack">
      <div className="ideas">{IDEAS.map(g => <div key={g.group}><h3>{g.group}</h3><div className="chips">{g.ideas.map(i => <Chip key={i} pressed={picks.includes(i)} onClick={() => toggle(i)}>{i}</Chip>)}</div></div>)}</div>
      <div className="chips">
        <button type="button" className="btn" disabled={!picks.length} onClick={start}>Start with {picks.length ? plural(picks.length, 'habit') : 'these'}</button>
        <button type="button" className="btn alt" onClick={onAdd}>Write my own</button>
      </div>
      {picks.length > 4 && <p className="soft">That is a lot at once. Three is easier to keep up, and you can add the rest later.</p>}
    </div>
  );
}
