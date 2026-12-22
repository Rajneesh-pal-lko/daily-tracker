import type { CSSProperties, ReactNode } from 'react';

/** Dark or white text, whichever reads better on a colour. */
function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 130 ? '#fff' : '#17363d';
}

export function Chip({ color, pressed, onClick, disabled, children }: {
  color?: string; pressed: boolean; onClick: () => void; disabled?: boolean; children: ReactNode;
}) {
  const style = color ? ({ '--c': color, '--t': textOn(color) } as CSSProperties) : undefined;
  return <button type="button" className="chip" style={style} aria-pressed={pressed} onClick={onClick} disabled={disabled}>{children}</button>;
}

/** The band under the menu: title, one line of text, controls on the right, and anything below. */
export function Hero({ title, text, controls, children }: { title: ReactNode; text: ReactNode; controls?: ReactNode; children?: ReactNode }) {
  return (
    <div className="wrap">
      <div className="hero"><div><h1>{title}</h1><p>{text}</p></div>{controls}</div>
      {children}
    </div>
  );
}

export function Stepper({ what, onPrev, onNext, atEnd, children }: {
  what: string; onPrev: () => void; onNext: () => void; atEnd: boolean; children?: ReactNode;
}) {
  return (
    <div className="step">
      <button type="button" aria-label={`Previous ${what}`} onClick={onPrev}>‹</button>
      {children}
      <button type="button" aria-label={`Next ${what}`} onClick={onNext} disabled={atEnd}>›</button>
    </div>
  );
}

/** Every screen is a band on top and its content below. */
export function Screen({ hero, children }: { hero: ReactNode; children: ReactNode }) {
  return <><div className="band">{hero}</div><main className="wrap">{children}</main></>;
}
