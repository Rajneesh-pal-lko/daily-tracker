import { mix } from '../plants/draw';

interface Gust { /** Where its front began, and when. */ x: number; at: number; speed: number; wide: number; force: number }

/**
 * The wind over the garden. A light breeze is always there, and now and then a gust moves across,
 * so the grass bends in one place first and then further along. It blows from another side every visit.
 */
export class Wind {
  readonly from: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  gusts: Gust[] = [];
  private next = 1.5;
  private readonly calm = mix(0.1, 0.2, Math.random());

  step(t: number, w: number) {
    if (t > this.next) {
      const strong = Math.random() ** 1.6, wide = mix(260, 520, Math.random());
      this.gusts.push({ x: this.from > 0 ? -wide : w + wide, at: t, speed: mix(210, 400, Math.random()), wide, force: mix(0.3, 1, strong) });
      /* After a strong one, often a second one follows closely. */
      this.next = t + (strong > 0.5 && Math.random() > 0.5 ? mix(1, 2, Math.random()) : mix(4, 9, Math.random()));
    }
    this.gusts = this.gusts.filter(g => this.front(g, t) * this.from < (this.from > 0 ? w + g.wide * 2 : g.wide * 2));
  }
  front(g: Gust, t: number) { return g.x + (t - g.at) * g.speed * this.from; }

  /** From about -1 to 1: how hard it blows here, and to which side. */
  at(x: number, t: number): number {
    let v = this.calm + 0.07 * Math.sin(t * 0.7 + x * 0.004) + 0.045 * Math.sin(t * 1.9 + x * 0.013);
    for (const g of this.gusts) {
      const d = (this.front(g, t) - x) * this.from / g.wide;
      /* Rises quickly at the front and dies away slowly behind it. */
      if (d > 0 && d < 2) v += g.force * (d < 0.35 ? (d / 0.35) ** 2 : ((2 - d) / 1.65) ** 1.5) * (0.86 + 0.14 * Math.sin(t * 5 + x * 0.02));
    }
    return v * this.from;
  }
}
