import { useEffect, useRef } from 'react';
import { percent, plural } from '@/lib/constants';
import { BECOME, FLOWER_SIZES, FULL, habitGrowth, news, type Planting } from '@/lib/garden';
import { allRounds } from '@/lib/growth';
import { howOften, type View } from '@/lib/plan';
import { dates } from '@/lib/occasions';
import { isOver } from '@/lib/rounds';
import { SPECIES } from '@/lib/species';
import { countsAsDone, mark, soFar, streak } from '@/lib/stats';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Drop, GoalCard } from './GoalCard';
import { PlantArt } from './plants/PlantArt';
import { Icon } from './ui';

const and = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] ?? '');

/** What a plant in the garden stands for, up close. A habit can be done right here. */
export function PlantDialog({ planting: p, data, now, onClose, onEdit, onWater, notify }: {
  planting: Planting; data: View; now: string; onClose: () => void; onEdit: () => void; onWater: (habit: string) => void; notify: Notify;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  const h = p.habit;

  const g = h && habitGrowth(h, data.log, now), s = h && streak(h, data.log, now), done = h && countsAsDone(mark(h, data.log, now)), small = g?.flowers[0] ?? 0;
  const goals = h ? data.plan.goals.filter(x => x.habits.includes(h.id) && !isOver(x, now)) : [];

  function water() {
    if (!h) return;
    const before = data.log[now]?.v[h.id] ?? '';
    tracker.change({ t: 'set', date: now, id: h.id, v: h.key[0]!.label });
    onWater(h.id);
    notify(`${h.name} done. ${news((g?.days ?? 0) + 1, p.flower)}`, () => tracker.change({ t: 'set', date: now, id: h.id, v: before }));
    onClose();
  }

  return (
    <dialog ref={ref} aria-label={p.name} className="plant-dialog" onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <button type="button" className="close" aria-label="Close" onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button>
      {p.goal && <GoalCard goal={p.goal} data={data} now={now} onEdit={onEdit} />}
      {h && g && s && <div className="stack">
        <div className="portrait"><PlantArt plant={p.plant} grown={p.grown} flowers={p.flowers} flower={p.flower} seed={p.seed} thirsty={p.thirsty} /></div>
        <div><h2>{h.name}</h2><p className="soft">{SPECIES[p.plant].name} · {howOften(h).toLowerCase()}{h.start > now && `, from ${dates({ start: h.start, end: h.start }, now)}`}</p></div>
        <div className="facts"><div><b>{g.days}</b>{g.days === 1 ? 'time' : 'times'} done</div><div><b>{s.run}</b>{s.run === 1 ? s.unit : `${s.unit}s`} in a row</div></div>
        <div><p>{g.days ? `${upper(and(g.flowers.map((n, k) => n && `${n} ${FLOWER_SIZES[k]}`).filter(x => !!x).reverse() as string[]))} ${g.days === 1 ? 'flower' : 'flowers'}. ` : ''}{small ? `${FULL - small} more, and the small ones join into ${BECOME} big ones.` : 'Each day you do it, a flower opens.'}</p>
          <div className="meter"><i style={{ width: percent(small / FULL) }} /></div></div>
        {goals.length > 0 ? <div className="links"><h3>It waters</h3>{goals.map(x => <div key={x.id}><span>{x.name}</span><b>{percent(allRounds(x, data.habits, data.log, now).now.grown)} grown</b></div>)}</div>
          : <p>It does not water a goal yet. <button type="button" className="link" onClick={onEdit}>Choose a goal</button></p>}
        <p className="soft">{[g.next && `${plural(g.next, 'more time')} and a new ${p.size} joins it.`, soFar(h, data.log, now) && `${soFar(h, data.log, now)}.`, g.thirsty && 'It looks thirsty.'].filter(Boolean).join(' ')}</p>
        <div className="chips"><button type="button" className="btn" disabled={done} onClick={water}><Drop />{done ? 'Watered today' : 'I did it today'}</button><button type="button" className="btn alt" onClick={onEdit}>Edit habit</button></div>
      </div>}
    </dialog>
  );
}
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
