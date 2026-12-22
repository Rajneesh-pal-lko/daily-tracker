const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const ORDER = ['peacock', 'deer', 'squirrel', 'rabbit', 'hedgehog', 'duck', 'duckling', 'bird', 'butterfly', 'bee', 'dragonfly'];
const MANY: Record<string, string> = { deer: 'deer', butterfly: 'butterflies', dragonfly: 'dragonflies' };

/** "a peacock, two rabbits and five birds" */
export function guestList(names: string[]): string {
  const parts = ORDER.map(name => ({ name, n: names.filter(x => x === name).length })).filter(x => x.n)
    .map(({ name, n }) => (n === 1 ? `a ${name}` : `${NUMBERS[n] ?? n} ${MANY[name] ?? `${name}s`}`));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? 'only the wind';
}
