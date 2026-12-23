import type { CSSProperties, ReactNode } from 'react';
import { MOODS } from '@/lib/constants';
import type { Marked } from '@/lib/stats';
import type { KeyColor, Kind } from '@/lib/types';

/** Dark or white, whichever reads better on a colour. */
function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 120 ? '#fff' : '#17171d';
}
export const paint = (color?: string) => (color ? ({ '--c': color, '--t': textOn(color) } as CSSProperties) : undefined);

const SIGNS: Record<Kind, string> = { done: 'M5 12.5l4.5 4.5L19 7.5', partly: 'M6 12h12', missed: 'M7 7l10 10M17 7L7 17', rest: 'M9 7v10M15 7v10' };

export function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
export const Cross = () => <Icon d={SIGNS.missed} size={16} />;
export const Sign = ({ mark, size }: { mark: KeyColor; size?: number }) => <Icon d={SIGNS[mark.kind]} size={size} />;

/*
 * One coloured-in square. The shape says how it counts, so nothing depends on telling colours apart:
 * full is done, half is partly, a dot is missed, a ring is a rest day. A faint one is from before the habit started.
 */
export const markClass = (mark: { kind: Kind } | null | undefined, early = false) => (mark ? `mark ${mark.kind}` : early ? 'mark early' : 'mark');
export const wordOf = (mark: Marked | null) => (!mark ? 'blank' : mark.auto === 'day' ? `${mark.label}, left empty` : mark.auto ? `${mark.label} this ${mark.auto}` : mark.label);
export const Mark = ({ mark }: { mark: KeyColor | null | undefined }) => <i className={markClass(mark)} style={paint(mark?.color)} />;

const MOUTHS = ['M7.5 13.5c1.5 4 7.5 4 9 0z', 'M8 14c1.5 2.5 6.5 2.5 8 0', 'M8.5 15h7', 'M8 16c1.5-2 6.5-2 8 0', 'M7.5 17c1.5-3.5 7.5-3.5 9 0'];
export function Face({ mood, size = 28 }: { mood: string; size?: number }) {
  const i = MOODS.findIndex(m => m.label === mood);
  return (
    <svg className="face" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill={MOODS[i]?.color ?? '#A9ADB8'} /><circle cx="8.5" cy="9.5" r="1.3" fill="#17171d" /><circle cx="15.5" cy="9.5" r="1.3" fill="#17171d" />
      <path d={MOUTHS[i] ?? MOUTHS[2]} fill={i === 0 ? '#17171d' : 'none'} stroke="#17171d" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Chip({ color, pressed, onClick, children }: { color?: string; pressed: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="chip" style={paint(color)} aria-pressed={pressed} onClick={onClick}>{children}</button>;
}

export function Arrows({ what, onPrev, onNext, atEnd }: { what: string; onPrev: () => void; onNext: () => void; atEnd: boolean }) {
  return (
    <div className="arrows">
      <button type="button" aria-label={`Previous ${what}`} onClick={onPrev}><Icon d="M14.5 6l-6 6 6 6" /></button>
      <button type="button" aria-label={`Next ${what}`} onClick={onNext} disabled={atEnd}><Icon d="M9.5 6l6 6-6 6" /></button>
    </div>
  );
}

/** Every screen: a coloured field with a big title, then its content. */
export function Screen({ title, text, controls, band, below, children }: {
  title: ReactNode; text?: ReactNode; controls?: ReactNode; band?: ReactNode; /** Full width, right under the field. */ below?: ReactNode; children?: ReactNode;
}) {
  return (
    <>
      <div className="band"><div className="wrap">
        <div className="hero"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{controls}</div>
        {band}
      </div></div>
      {below}
      <main className="wrap">{children}</main>
    </>
  );
}
