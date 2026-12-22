import { Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';

/*
 * Draws our plants on a canvas. They are made as SVG elements, for the cards and dialogs. In the garden hundreds
 * of them move in the wind at once, which only a canvas does smoothly, so this walks through the same elements
 * and paints them. It knows exactly the elements that the plants and the things in the garden use.
 */
export type Shade = (color: string) => string;
type Props = Record<string, unknown> & { children?: ReactNode };
interface Style { fill?: string; stroke?: string; width: number; cap: CanvasLineCap }
type Fill = string | CanvasGradient;

const num = (v: unknown, or = 0) => (v === undefined ? or : Number(v));

export function paint(ctx: CanvasRenderingContext2D, node: ReactNode, shade: Shade, classes: Record<string, string> = {}) {
  const gradients = new Map<string, CanvasGradient>();

  const color = (v: string | undefined): Fill | null => {
    if (!v || v === 'none') return null;
    const id = /^url\(#(.+)\)$/.exec(v)?.[1];
    return id ? gradients.get(id) ?? null : shade(v);
  };

  function gradient(p: Props) {
    const g = ctx.createLinearGradient(num(p.x1), num(p.y1), num(p.x2), num(p.y2));
    for (const stop of elements(p.children)) { const s = stop.props as Props; g.addColorStop(num(s.offset), shade(String(s.stopColor))); }
    gradients.set(String(p.id), g);
  }

  function draw(n: ReactNode, style: Style) {
    for (const el of elements(n)) {
      const p = el.props as Props;
      const type = el.type as unknown;
      if (typeof type === 'function') { draw((type as (p: Props) => ReactNode)(p), style); continue; }
      if (type === Fragment || type === 'defs') { draw(p.children, style); continue; }
      if (type === 'linearGradient') { gradient(p); continue; }
      ctx.save();
      if (p.opacity !== undefined) ctx.globalAlpha *= num(p.opacity);
      if (p.transform) transform(ctx, String(p.transform));
      const own: Style = {
        fill: (p.fill as string) ?? classes[String(p.className)] ?? style.fill, stroke: (p.stroke as string) ?? style.stroke,
        width: num(p.strokeWidth, style.width), cap: (p.strokeLinecap as CanvasLineCap) ?? style.cap,
      };
      if (type === 'path' || type === 'ellipse') {
        const shape = new Path2D(type === 'path' ? String(p.d) : undefined);
        if (type === 'ellipse') shape.ellipse(num(p.cx), num(p.cy), num(p.rx), num(p.ry), 0, 0, 6.2832);
        const fill = color(own.fill ?? (own.stroke ? undefined : '#000000')), stroke = color(own.stroke);
        if (fill) { ctx.fillStyle = fill; ctx.fill(shape); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = own.width; ctx.lineCap = own.cap; ctx.stroke(shape); }
      } else draw(p.children, own);
      ctx.restore();
    }
  }
  draw(node, { width: 1, cap: 'butt' });
}

function* elements(node: ReactNode): Generator<ReactElement> {
  if (Array.isArray(node)) for (const n of node as ReactNode[]) yield* elements(n);
  else if (isValidElement(node)) yield node;
}

function transform(ctx: CanvasRenderingContext2D, text: string) {
  for (const [, name, args] of text.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a = 0, b] = args!.split(/[\s,]+/).map(Number);
    if (name === 'translate') ctx.translate(a, b ?? 0);
    else if (name === 'scale') ctx.scale(a, b ?? a);
    else if (name === 'rotate') ctx.rotate((a * Math.PI) / 180);
  }
}

/** Colours as they look in this light: each is multiplied with the colour of the light. */
export function shadeWith([r, g, b]: readonly [number, number, number]): Shade {
  const known = new Map<string, string>();
  return color => {
    let out = known.get(color);
    if (out) return out;
    const hex = color.length === 4 ? color.replace(/[^#]/g, '$&$&') : color, n = parseInt(hex.slice(1, 7), 16), alpha = hex.length > 7 ? parseInt(hex.slice(7, 9), 16) / 255 : 1;
    out = `rgb(${Math.round((n >> 16) * r)} ${Math.round(((n >> 8) & 255) * g)} ${Math.round((n & 255) * b)} / ${alpha.toFixed(2)})`;
    known.set(color, out);
    return out;
  };
}
