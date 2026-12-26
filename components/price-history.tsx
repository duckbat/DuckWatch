'use client';
import { useMemo, useRef, useState } from 'react';
import { money } from '../lib/market';
import { median } from '../lib/metrics';
import { cn, ui } from './ui';

export type HistoryPrice = { date: string; price: number };
type Bucket = { start: string; value: number; n: number; low: number; high: number };

const W = 600,
  H = 224,
  L = 62,
  R = 8,
  T = 12,
  B = 28;
const DAY = 86_400_000;

function bucketStart(date: string, monthly: boolean) {
  const d = new Date(date + 'T00:00:00Z');
  if (monthly) return `${date.slice(0, 7)}-01`;
  const dow = (d.getUTCDay() + 6) % 7; // Monday-based weeks
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

function ticksFor(min: number, max: number) {
  // Small changes should look small, so the scale covers at least a tenth of the price.
  const pad = Math.max(0, (max * 0.1 - (max - min)) / 2);
  min -= pad;
  max += pad;
  const raw = (max - min) / 4,
    mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= Math.ceil(max / step) * step + step / 2; v += step) out.push(v);
  return out;
}

/** Weekly (or monthly) median of observed exact-reference prices. Weeks without prices are skipped, not invented. */
export default function PriceHistory({
  prices,
  currency,
  period,
}: {
  prices: HistoryPrice[];
  currency: string;
  period: string;
}) {
  const [now] = useState(() => Date.now());
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const monthly = period === '36500';

  const buckets = useMemo<Bucket[]>(() => {
    const groups = new Map<string, number[]>();
    for (const p of prices) {
      const k = bucketStart(p.date, monthly);
      groups.set(k, [...(groups.get(k) || []), p.price]);
    }
    return [...groups]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([start, xs]) => ({
        start,
        value: median(xs)!,
        n: xs.length,
        low: Math.min(...xs),
        high: Math.max(...xs),
      }));
  }, [prices, monthly]);

  const geo = useMemo(() => {
    const end = now;
    // The line always starts at the left edge: at the chosen range, or at the first price when that is later.
    const first = buckets.length ? +new Date(buckets[0].start) : end;
    const start = Math.min(Math.max(first, period === '36500' ? 0 : end - Number(period) * DAY), end - 7 * DAY);
    const vals = buckets.map((b) => b.value);
    const ticks = vals.length ? ticksFor(Math.min(...vals), Math.max(...vals)) : [0, 1];
    const lo = ticks[0],
      hi = ticks[ticks.length - 1];
    const x = (d: string) => L + (Math.max(0, +new Date(d) - start) / (end - start)) * (W - L - R);
    const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
    const span = end - start;
    const fmt = new Intl.DateTimeFormat(
      'en',
      span <= 100 * DAY ? { day: 'numeric', month: 'short' } : { month: 'short', year: '2-digit' },
    );
    return { x, y, ticks, lo, xticks: Array.from({ length: 5 }, (_, i) => start + (span * i) / 4), fmt };
  }, [buckets, period, now]);

  if (!buckets.length)
    return (
      <div className="pt-9 pb-6 text-center text-muted [&_p]:mt-0 [&_p]:mb-1 [&_p]:text-[14px] [&_p]:text-ink-2">
        <p>No dated prices for this watch in this range yet.</p>
        <small>The history grows as new listings are found.</small>
      </div>
    );

  const pts = buckets.map((b, i) => ({ b, cx: i ? geo.x(b.start) : L, cy: geo.y(b.value) }));
  const last = pts[pts.length - 1];
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(' ');
  // The latest price holds until today; dashed when no newer week or month has a price.
  const held = `M${last.cx.toFixed(1)},${last.cy.toFixed(1)} H${W - R}`;
  const stale = last.b.start !== bucketStart(new Date(now).toISOString().slice(0, 10), monthly);
  const area = `${line} H${W - R} V${H - B} H${L} Z`;
  const h = hover !== null ? pts[hover] : null;
  const label = (b: Bucket) =>
    monthly
      ? new Date(b.start + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
      : `Week of ${new Date(b.start + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.cx - vx) < Math.abs(pts[best].cx - vx)) best = i;
    });
    setHover(best);
  }

  return (
    <div className="mt-3">
      <p className="mt-0 mb-1.5 text-xs text-muted">Median price per {monthly ? 'month' : 'week'}</p>
      <div className="relative [&>svg]:block [&>svg]:h-auto [&>svg]:w-full [&>svg]:cursor-crosshair [&>svg]:overflow-visible">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Price history: ${buckets.map((b) => `${b.start} ${money(b.value, currency)}`).join(', ')}`}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="history-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-live)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--color-live)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {geo.ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={geo.y(t)} y2={geo.y(t)} stroke="var(--color-line-2)" />
              <text x={L - 10} y={geo.y(t) + 4} textAnchor="end" className={ui.axis}>
                {money(t, currency)}
              </text>
            </g>
          ))}
          {geo.xticks.map((t, i) => (
            <text
              key={t}
              x={L + ((W - L - R) * i) / 4}
              y={H - 8}
              textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
              className={ui.axis}
            >
              {i === 4 ? 'Today' : geo.fmt.format(t)}
            </text>
          ))}
          <path d={area} fill="url(#history-fill)" />
          <g fill="none" stroke="var(--color-live)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
            <path d={line} />
            <path d={held} strokeDasharray={stale ? '2 6' : undefined} />
          </g>
          {pts.map((p, i) => (
            <circle
              key={p.b.start}
              cx={p.cx}
              cy={p.cy}
              r={hover === i ? 5 : pts.length > 30 ? 0 : 3}
              fill="var(--color-live)"
              stroke="#fff"
              strokeWidth="1.5"
            />
          ))}
          {h && (
            <g pointerEvents="none">
              <line
                x1={h.cx}
                x2={h.cx}
                y1={T}
                y2={H - B}
                stroke="var(--color-ink-2)"
                strokeDasharray="3 4"
                opacity="0.5"
              />
              <circle cx={h.cx} cy={h.cy} r={5} fill="var(--color-live)" stroke="#fff" strokeWidth="2" />
            </g>
          )}
          <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" />
        </svg>
        {h && (
          <div
            className={cn(ui.chartTip, 'pointer-events-none w-[210px]', h.cx > W * 0.62 && ui.chartTipLeft)}
            style={{ left: `${(h.cx / W) * 100}%`, top: `${(h.cy / H) * 100}%` }}
          >
            <span className={cn(ui.tipKind, 'font-semibold text-ink-2')}>{label(h.b)}</span>
            <strong>{money(h.b.value, currency)}</strong>
            <small>
              {h.b.n} price{h.b.n === 1 ? '' : 's'}
              {h.b.n > 1 && (
                <>
                  {' '}
                  · {money(h.b.low, currency)} – {money(h.b.high, currency)}
                </>
              )}
            </small>
          </div>
        )}
      </div>
      {pts.length === 1 && <p className={ui.fine}>Only one {monthly ? 'month' : 'week'} has prices so far.</p>}
    </div>
  );
}
