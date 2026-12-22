export type Random = () => number;
/** Numbers from 0 to 1 that look random, and are the same every time for the same seed. */
export function random(seed: number): Random {
  let s = (seed % 2147483646) + 1;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  next(); next();
  return next;
}
