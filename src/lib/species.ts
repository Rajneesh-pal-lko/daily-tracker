/*
 * What can grow in the garden. The size follows how long something takes: what you do daily is a
 * flower, weekly a bush, monthly a small tree, and a goal for the year is one of the great trees.
 */
export type Size = 'flower' | 'bush' | 'tree' | 'giant';

export const SPECIES = {
  sunflower: { name: 'Sunflower', size: 'flower' },
  tulip: { name: 'Tulip', size: 'flower' },
  lavender: { name: 'Lavender', size: 'flower' },
  poppy: { name: 'Poppy', size: 'flower' },
  marigold: { name: 'Marigold', size: 'flower' },
  daisy: { name: 'Daisy', size: 'flower' },
  rose: { name: 'Rose bush', size: 'bush' },
  hydrangea: { name: 'Hydrangea', size: 'bush' },
  jasmine: { name: 'Jasmine', size: 'bush' },
  berry: { name: 'Berry bush', size: 'bush' },
  fern: { name: 'Fern', size: 'bush' },
  blossom: { name: 'Cherry blossom', size: 'tree' },
  orange: { name: 'Orange tree', size: 'tree' },
  wisteria: { name: 'Wisteria', size: 'tree' },
  maple: { name: 'Maple', size: 'tree' },
  birch: { name: 'Birch', size: 'tree' },
  mango: { name: 'Mango tree', size: 'giant' },
  gulmohar: { name: 'Gulmohar', size: 'giant' },
  banyan: { name: 'Banyan', size: 'giant' },
  pine: { name: 'Pine', size: 'giant' },
  willow: { name: 'Willow', size: 'giant' },
  palm: { name: 'Coconut palm', size: 'giant' },
} as const satisfies Record<string, { name: string; size: Size }>;

export type Plant = keyof typeof SPECIES;
export const PLANTS = Object.keys(SPECIES) as Plant[];
export const isPlant = (v: unknown): v is Plant => typeof v === 'string' && Object.hasOwn(SPECIES, v);
export const ofSize = (size: Size) => PLANTS.filter(p => SPECIES[p].size === size);

/** A whole number from an id, the same on every device. */
export const numberOf = (id: string) => { let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 1000003; return n; };
