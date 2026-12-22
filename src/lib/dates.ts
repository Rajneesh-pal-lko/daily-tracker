/* Dates are yyyy-mm-dd strings in the person's own time zone, never UTC. */
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const today = () => iso(new Date());

export function parse(s: string): Date {
  const [y = 0, m = 1, d = 1] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export const monday = (s: string) => addDays(s, -((parse(s).getDay() + 6) % 7));

/** month is 0 to 11 */
export const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/** "2027-01" plus or minus n months */
export function addMonths(ym: string, n: number): string {
  const d = parse(`${ym}-01`);
  d.setMonth(d.getMonth() + n);
  return iso(d).slice(0, 7);
}

export const format = (s: string, o: Intl.DateTimeFormatOptions) => parse(s).toLocaleDateString('en-GB', o);

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Every date of a "yyyy-mm" month. */
export const monthDays = (month: string) =>
  Array.from({ length: daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5)) - 1) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
