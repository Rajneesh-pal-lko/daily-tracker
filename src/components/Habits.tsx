import { percent, plural } from '@/lib/constants';
import { addDays, format } from '@/lib/dates';
import { growth, standing, type Growth } from '@/lib/growth';
import { isDaily, type Goal, type View } from '@/lib/plan';
import { averageRate, mark, soFar, streak } from '@/lib/stats';
import type { Habit } from '@/lib/types';
import { changePlan, tracker } from '@/lib/use-tracker';
import { Garden } from './Garden';
import { PlantArt } from './PlantArt';
import { Icon, Mark, Screen, paint } from './ui';

const IDEAS = ['Run 10 km', 'Read 12 books', 'Sleep better', 'Save for a trip', 'Learn a language', 'Feel calmer'];

export function Habits({ data, now, onAdd, onEdit, onAddGoal, onEditGoal }: {
  data: View; now: string; onAdd: () => void; onEdit: (h: Habit) => void; onAddGoal: (name?: string) => void; onEditGoal: (g: Goal) => void;
}) {
  const active = data.habits.filter(h => !h.archived), archived = data.habits.filter(h => h.archived), { goals } = data.plan;
  const week = averageRate(active, data.log, addDays(now, -6), now, now);
  const weather = week === null ? '' : week >= 0.7 ? `Sunny: you did ${percent(week)} of your plan in the last 7 days.` : week >= 0.4 ? `Some clouds: you did ${percent(week)} of your plan in the last 7 days.` : 'A grey week. One square today brings the sun back.';
  const groups = [
    { name: 'Daily', habits: active.filter(isDaily) },
    { name: 'Weekly', habits: active.filter(h => !h.monthly && h.goal < 7) },
    { name: 'Monthly', habits: active.filter(h => h.monthly) },
  ].filter(g => g.habits.length);

  /** Swaps a habit with the next one of its own group. */
  function move(group: Habit[], i: number, by: number) {
    const a = group[i]?.id, b = group[i + by]?.id;
    if (!a || !b) return;
    tracker.change({ t: 'order', ids: [...active, ...archived].map(h => (h.id === a ? b : h.id === b ? a : h.id)) });
  }

  return (
    <Screen title="Habits and goals" text={goals.length ? `${weather} Every habit you do waters the goals it belongs to.` : 'Plant a goal, link the habits that lead to it, and watch it grow each day you do them.'}
      controls={<button type="button" className="btn plant-btn" onClick={() => onAddGoal()}><Icon d="M12 5v14M5 12h14" size={20} />Plant a goal</button>}
      below={<Garden data={data} now={now} onPick={id => document.getElementById(id)?.scrollIntoView({ block: 'center', behavior: 'smooth' })} />}>
      <div className="stack">
        {goals.length > 0 ? <section className="goals" aria-label="Goals">{goals.map(g => <GoalCard key={g.id} goal={g} data={data} now={now} onEdit={() => onEditGoal(g)} />)}</section>
          : <section className="card"><h2>What do you want to achieve?</h2><div className="chips">{IDEAS.map(i => <button type="button" className="chip" key={i} onClick={() => onAddGoal(i)}>{i}</button>)}</div></section>}

        <section aria-label="Your habits">
          <div className="head"><h2>Your habits</h2><button type="button" className="btn alt" onClick={onAdd}>Add a habit</button></div>
          {!active.length && <p className="soft">No habits yet. Add two or three to start.</p>}
          <div className="groups">{groups.map(g => (
            <div className="card" key={g.name}><h3>{g.name}</h3>
              {g.habits.map((h, i) => {
                const s = streak(h, data.log, now), waters = goals.filter(x => x.habits.includes(h.id));
                return (
                  <div className="line" key={h.id}>
                    <div className="named" style={paint(h.key[0]?.color)}><h4>{h.name}</h4>
                      <span className="soft">{[soFar(h, data.log, now), s.run > 1 && `${plural(s.run, s.unit)} in a row`].filter(Boolean).join(' · ') || 'Every day'}</span>
                      {waters.length > 0 && <span className="soft waters"><Drop />{waters.map(w => w.name).join(', ')}</span>}</div>
                    <div className="chips nowrap">
                      <button type="button" className="btn alt" aria-label={`Move ${h.name} up`} disabled={!i} onClick={() => move(g.habits, i, -1)}>↑</button>
                      <button type="button" className="btn alt" aria-label={`Move ${h.name} down`} disabled={i === g.habits.length - 1} onClick={() => move(g.habits, i, 1)}>↓</button>
                      <button type="button" className="btn alt" aria-label={`Edit ${h.name}`} onClick={() => onEdit(h)}>Edit</button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}</div>
        </section>
        {archived.length > 0 && <section className="card"><h2>Archived</h2><p className="soft">Hidden from your day. Their history is kept.</p>
          {archived.map(h => <div className="line" key={h.id}><h4>{h.name}</h4><button type="button" className="btn alt" onClick={() => tracker.change({ t: 'habit', habit: { ...h, archived: false } }, 50)}>Restore</button></div>)}</section>}
      </div>
    </Screen>
  );
}

export const Drop = () => <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M7 1C10 5 13 8 13 10.5A6 5.3 0 0 1 1 10.5C1 8 4 5 7 1z" fill="#4db2ff" /></svg>;

function GoalCard({ goal, data, now, onEdit }: { goal: Goal; data: View; now: string; onEdit: () => void }) {
  const g = growth(goal, data.habits, data.log, now);
  const linked = data.habits.filter(h => goal.habits.includes(h.id));
  const finish = (i: number) => changePlan(p => ({ ...p, goals: p.goals.map(x => (x.id !== goal.id ? x : { ...x, steps: x.steps.map((s, j) => (i !== j ? s : s.done ? { text: s.text } : { ...s, done: now })) })) }));
  const water = Number.isInteger(g.water) ? g.water : g.water.toFixed(1);

  return (
    <article className="card goal-card" id={goal.id} aria-label={goal.name}>
      <div className="head"><h2>{goal.name}</h2><button type="button" className="btn alt" aria-label={`Edit goal ${goal.name}`} onClick={onEdit}>Edit</button></div>
      <div className="goal-main">
        <PlantArt plant={goal.plant} grown={g.grown} thirsty={g.thirsty} size={116} />
        <div>
          <p><b className="big">{percent(g.grown)}</b> grown</p>
          <p className="soft">{water} of {g.total} waterings, until {format(goal.end, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          <p className="standing">{standing(goal, g, now)}{g.thirsty && ` ${g.dry === null ? 'It is waiting for its first water.' : `It is thirsty: last watered ${plural(g.dry, 'day')} ago.`}`}</p>
        </div>
      </div>
      {g.line.length > 1 && <Line g={g} />}
      {linked.length > 0 && <div className="links">{linked.map(h => <div key={h.id}><span>{h.name}</span><span className="recent" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => addDays(now, i - 6)).map(d => <Mark key={d} mark={mark(h, data.log, d)} />)}</span></div>)}</div>}
      {goal.steps.length > 0 && <div className="steps">{goal.steps.map((s, i) => <label key={i}><input type="checkbox" checked={!!s.done} onChange={() => finish(i)} /><span>{s.text}</span></label>)}</div>}
      {goal.reward && <p className="soft">{g.grown >= 1 ? 'You earned it: ' : 'Reward: '}{goal.reward}</p>}
    </article>
  );
}

/** How the goal really grew, over a dashed line for the plan. */
function Line({ g }: { g: Growth }) {
  const W = 300, H = 70, span = Math.max(g.span, g.line.length), x = (i: number) => ((i / (span - 1)) * W).toFixed(1), y = (v: number) => (H - v * H).toFixed(1);
  const every = Math.ceil(g.line.length / 120), points = g.line.map((v, i) => [i, v] as const).filter(([i]) => i % every === 0 || i === g.line.length - 1);
  const path = points.map(([i, v]) => `${x(i)} ${y(v)}`).join('L'), end = x(g.line.length - 1);
  return (
    <figure className="growth"><svg viewBox={`0 -4 ${W} ${H + 8}`} preserveAspectRatio="none" role="img" aria-label={`Grown ${percent(g.grown)}. The plan for today is ${percent(g.planned)}.`}>
      <path className="area" d={`M0 ${H}L${path}L${end} ${H}z`} /><path className="plan" d={`M0 ${H}L${x(g.span - 1)} 0`} /><path className="real" d={`M${path}`} />
    </svg><figcaption className="soft"><span>Your growth</span><span>The plan</span></figcaption></figure>
  );
}
