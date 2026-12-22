import type { CSSProperties, ReactNode } from 'react';
import type { KeyColor, Kind } from '@/lib/types';

/** Dark or white, whichever reads better on a colour. */
function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 130 ? '#fff' : '#17363d';
}
export const paint = (color?: string) => (color ? ({ '--c': color, '--t': textOn(color) } as CSSProperties) : undefined);

/* Each way of counting also has its own sign, so nothing depends on telling colours apart. */
const SIGNS: Record<Kind, string> = { done: 'M5 12.5l4.5 4.5L19 7.5', partly: 'M6 12h12', missed: 'M7 7l10 10M17 7L7 17', rest: 'M9 7v10M15 7v10' };

export function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
export const Sign = ({ mark, size }: { mark: KeyColor; size?: number }) => <Icon d={SIGNS[mark.kind]} size={size} />;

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

/** Every screen: a band with a title, then its content. */
export function Screen({ title, text, controls, band, children }: {
  title: ReactNode; text?: ReactNode; controls?: ReactNode; band?: ReactNode; children?: ReactNode;
}) {
  return (
    <>
      <div className="band"><div className="wrap">
        <div className="hero"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{controls}</div>
        {band}
      </div></div>
      <main className="wrap">{children}</main>
    </>
  );
}
