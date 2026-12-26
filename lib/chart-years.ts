/** A stretch of the timeline, in ms. */
type Range = { start: number; end: number };

const newYear = (year: number) => Date.UTC(year, 0, 1);
const yearOf = (t: number) => new Date(t).getUTCFullYear();

const MANY = 50;

/** The years to choose from, newest first. Empty when there are too few dates to be worth splitting up. */
export function yearChoices(dates: string[]): number[] {
  const years = [...new Set(dates.map((d) => Number(d.slice(0, 4))))].filter(Boolean).sort((a, b) => b - a);
  return dates.length >= MANY && years.length > 1 ? years : [];
}

/** The part of a year that lies inside the limits. */
export const yearRange = (year: number, limit: Range): Range => ({
  start: Math.max(newYear(year), limit.start),
  end: Math.min(newYear(year + 1) - 1, limit.end),
});

/** Splits a range into its years; the first and last one can be partial. */
export function yearColumns(range: Range): (Range & { year: number })[] {
  const first = yearOf(range.start);
  return Array.from({ length: yearOf(range.end) - first + 1 }, (_, i) => ({
    year: first + i,
    ...yearRange(first + i, range),
  }));
}
