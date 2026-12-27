import { percent, plural } from '@/lib/constants';
import { addDays } from '@/lib/dates';
import { allRounds, standing, type Growth } from '@/lib/growth';
import type { Goal, View } from '@/lib/plan';
import { EVERY, tick, when } from '@/lib/rounds';
import { numberOf } from '@/lib/species';
import { mark } from '@/lib/stats';
import { editGoal } from '@/lib/use-tracker';
import { PlantArt } from './plants/PlantArt';
import { Cross, Mark } from './ui';
import { PadButton, PadText } from './Workpad';

export const Drop = () => <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M7 1C10 5 13 8 13 10.5A6 5.3 0 0 1 1 10.5C1 8 4 5 7 1z" fill="#4db2ff" /></svg>;

/** The one-time tasks of a goal, to tick off. */
export function Steps({ goal, round, now }: { goal: Goal; round: Goal; now: string }) {
  return <div className="steps">{round.steps.map((s, i) => <label key={i}><input type="checkbox" checked={!!s.done} disabled={goal.repeat && now < goal.start} onChange={() => editGoal(goal.id, g => tick(g, i, now))} /><span>{s.text}</span></label>)}</div>;
}

export function GoalCard({ goal, data, now, onEdit }: { goal: Goal; data: View; now: string; onEdit: () => void }) {
  const { now: g, goal: round, earlier, reached } = allRounds(goal, data.habits, data.log, now);
  const linked = data.habits.filter(h => goal.habits.includes(h.id));
  const water = Number.isInteger(g.water) ? g.water : g.water.toFixed(1);

  return (
    <article className="card goal-card" id={goal.id} aria-label={goal.name}>
      <div className="head"><h3>{goal.name}</h3><button type="button" className="btn alt" aria-label={`Edit goal ${goal.name}`} onClick={onEdit}>Edit</button></div>
      <div className="goal-main">
        <PlantArt plant={goal.plant} grown={[g.grown]} seed={numberOf(goal.id)} thirsty={g.thirsty} width={128} />
        <div>
          <p className="soft">{when(goal, now)}{goal.repeat && goal.period !== 'own' && <>, {EVERY[goal.period]}</>}</p>
          <p><b className="big">{percent(g.grown)}</b> {goal.repeat ? 'done' : 'grown'}</p>
          <p className="soft">{water} of {plural(g.total, linked.length ? 'watering' : 'task')}</p>
          <p className="standing">{standing(round, g, now)}{g.thirsty && now <= round.end && ` ${g.dry === null ? 'It is waiting for its first water.' : `It is thirsty: last watered ${plural(g.dry, 'day')} ago.`}`}</p>
        </div>
      </div>
      {earlier.length > 0 && <div className="earlier"><span>Reached {plural(reached, 'time')} before</span><span className="fills" aria-hidden="true">{earlier.slice(-10).map((v, i) => <Fill key={i} share={v} />)}</span></div>}
      {g.line.length > 1 && !(goal.period === 'week') && <Line g={g} />}
      {linked.length > 0 && <div className="links">{linked.map(h => <div key={h.id}><span>{h.name}</span><span className="recent" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => addDays(now, i - 6)).map(d => <Mark key={d} mark={mark(h, data.log, d)} />)}</span></div>)}</div>}
      {goal.steps.length > 0 && <Steps goal={goal} round={round} now={now} />}
      {goal.reward && <p className="soft">{g.grown >= 1 ? 'You earned it: ' : 'Reward: '}{goal.reward}</p>}
      <PadText id={goal.id} />
      <PadButton id={goal.id} name={goal.name} />
    </article>
  );
}

/** A small jar, filled as far as it went. Full ones stand out, and one that was not reached in time has a cross. */
export const Fill = ({ share, name, missed = false }: { share: number; name?: string; missed?: boolean }) => <span><span className={share >= 1 ? 'fill full' : 'fill'}><i style={{ height: `${Math.min(1, share) * 100}%` }} />{missed && <Cross />}</span>{name && <small>{name}</small>}</span>;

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
