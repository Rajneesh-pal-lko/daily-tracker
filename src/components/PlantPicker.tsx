import { PLANTS, SPECIES, ofSize, type Plant, type Size } from '@/lib/species';
import { PlantArt } from './plants/PlantArt';

/** Plants to choose from: those of one size, or all of them. */
export function PlantPicker({ size, value, onPick }: { size?: Size; value: Plant; onPick: (p: Plant) => void }) {
  return (
    <div className="plant-choice" role="group" aria-label="Plant">
      {(size ? ofSize(size) : PLANTS).map(p => <button type="button" key={p} aria-pressed={value === p} onClick={() => onPick(p)}><PlantArt plant={p} grown={[1]} seed={7} />{SPECIES[p].name}</button>)}
    </div>
  );
}
