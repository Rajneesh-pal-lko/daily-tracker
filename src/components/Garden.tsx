import { percent } from '@/lib/constants';
import { growth } from '@/lib/growth';
import type { View } from '@/lib/plan';
import { PlantArt } from './PlantArt';

/** All goals as plants in one landscape. `watered` is the habit just done, whose plants get a few drops. */
export function Garden({ data, now, onPick, watered }: { data: View; now: string; onPick: (id: string) => void; watered?: { id: string; n: number } | null }) {
  const plants = data.plan.goals.map(goal => ({ goal, g: growth(goal, data.habits, data.log, now) }));
  return (
    <div className="garden">
      <i className="sun" aria-hidden="true" />
      <svg className="hills" viewBox="0 0 1200 160" preserveAspectRatio="none" aria-hidden="true"><path className="far" d="M0 70C180 10 330 20 520 62S900 96 1200 24V160H0z" /><path className="near" d="M0 104C240 62 420 76 640 100S1010 120 1200 82V160H0z" /></svg>
      <div className="plants">
        {plants.map(({ goal, g }) => (
          <button type="button" key={goal.id} onClick={() => onPick(goal.id)} aria-label={`${goal.name}: ${percent(g.grown)} grown${g.thirsty ? ', thirsty' : ''}`}>
            {watered && goal.habits.includes(watered.id) && <span className="drops" key={watered.n} aria-hidden="true"><i /><i /><i /><i /></span>}
            <PlantArt plant={goal.plant} grown={g.grown} thirsty={g.thirsty} size={130} />
            <span className="tag"><b>{goal.name}</b>{percent(g.grown)}</span>
          </button>
        ))}
        {!plants.length && [0, 0.12, 0.45, 1].map(g => <span className="ghost" key={g} aria-hidden="true"><PlantArt plant="mango" grown={g} size={130} /></span>)}
      </div>
    </div>
  );
}
