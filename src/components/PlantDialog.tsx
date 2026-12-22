import { useEffect, useRef } from 'react';
import { plural } from '@/lib/constants';
import { habitGrowth, type Planting } from '@/lib/garden';
import { howOften, type View } from '@/lib/plan';
import { SPECIES } from '@/lib/species';
import { countsAsDone, mark, soFar, streak } from '@/lib/stats';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Drop, GoalCard } from './GoalCard';
import { PlantArt } from './plants/PlantArt';
import { Icon } from './ui';

const JOINS = { flower: 'flower', bush: 'bush', tree: 'tree', giant: 'tree' } as const;

/** What a plant in the garden stands for, up close. A habit can be done right here. */
export function PlantDialog({ planting: p, data, now, onClose, onEdit, onWater, notify }: {
  planting: Planting; data: View; now: string; onClose: () => void; onEdit: () => void; onWater: (habit: string) => void; notify: Notify;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  const h = p.habit;

  function water() {
    if (!h) return;
    const before = data.log[now]?.v[h.id] ?? '';
    tracker.change({ t: 'set', date: now, id: h.id, v: h.key[0]!.label });
    onWater(h.id);
    notify(`${h.name} done. Your ${SPECIES[p.plant].name.toLowerCase()} got water.`, () => tracker.change({ t: 'set', date: now, id: h.id, v: before }));
    onClose();
  }

  const g = h && habitGrowth(h, data.log, now), s = h && streak(h, data.log, now), done = h && countsAsDone(mark(h, data.log, now));
  return (
    <dialog ref={ref} aria-label={p.name} className="plant-dialog" onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === ref.current) onClose(); }}>
      <button type="button" className="close" aria-label="Close" onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button>
      {p.goal && <GoalCard goal={p.goal} data={data} now={now} onEdit={onEdit} />}
      {h && g && s && <div className="stack">
        <div className="portrait"><PlantArt plant={p.plant} grown={p.grown} seed={p.seed} thirsty={p.thirsty} /></div>
        <div><h2>{h.name}</h2><p className="soft">{SPECIES[p.plant].name} · {howOften(h).toLowerCase()}</p></div>
        <div className="facts"><div><b>{Math.ceil(g.times)}</b>{g.times <= 1 ? 'time' : 'times'} watered</div><div><b>{s.run}</b>{s.run === 1 ? s.unit : `${s.unit}s`} in a row</div></div>
        <p>{[g.next && `${plural(g.next, 'more time')} and a new ${JOINS[p.size]} joins it.`, soFar(h, data.log, now) && `${soFar(h, data.log, now)}.`, g.thirsty && 'It looks thirsty.'].filter(Boolean).join(' ')}</p>
        <div className="chips"><button type="button" className="btn" disabled={done} onClick={water}><Drop />{done ? 'Watered today' : 'I did it today'}</button><button type="button" className="btn alt" onClick={onEdit}>Edit habit</button></div>
      </div>}
    </dialog>
  );
}
