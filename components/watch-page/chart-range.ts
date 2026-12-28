/** Round values that cover this stretch of the price scale. */
export function niceTicks(min: number, max: number, count = 5) {
  if (min === max) {
    min = min * 0.9;
    max = max * 1.1 || 1;
  }
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  return ticks;
}

/** A stretch of the timeline (in ms) or of the price scale. */
export type Range = { start: number; end: number };
export const span = (r: Range) => r.end - r.start;
export const holds = (r: Range, v: number) => v >= r.start && v <= r.end;

/** A range of this width from `start`, kept inside the limits. */
export function place(start: number, width: number, limit: Range, min: number): Range {
  const w = Math.min(Math.max(width, min), span(limit));
  const from = Math.min(Math.max(start, limit.start), limit.end - w);
  return { start: from, end: from + w };
}

/** factor < 1 zooms in; `at` is the point that stays put (0 = start, 1 = end). */
export const scale = (r: Range, factor: number, at: number, limit: Range, min: number) =>
  place(r.start + span(r) * at * (1 - factor), span(r) * factor, limit, min);
