'use client';
import { useMemo, useRef, useState } from 'react';
import { money } from '../../lib/market';
import { median } from '../../lib/metrics';
import { Mark } from '../paint/mark';
import { cn, ui } from '../ui/styles';
import { place, scale, span, type Range } from './chart-range';
import { chart, priceHistory as s } from './styles';
import { useWheelZoom } from './use-wheel-zoom';

export type HistoryPrice = { date: string; price: number };
type Bucket = { start: string; value: number; n: number; low: number; high: number };

const W = 520,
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

function bucketEnd(start: string, monthly: boolean) {
  if (!monthly) return +new Date(start) + 7 * DAY - 1;
  const d = new Date(start + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + 1);
  return +d - 1;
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

type Props = { prices: HistoryPrice[]; currency: string; period: string };

/**
 * Weekly (or monthly) median of observed exact-reference prices. Weeks without prices are skipped, not invented.
 * Dragging from one point to another shows how much the price changed between them, until the drag ends.
 */
export default function PriceHistory({ prices, currency, period }: Props) {
  const [now] = useState(() => Date.now());
  const [hover, setHover] = useState<number | null>(null);
  /** The points a drag went from and to, by the start of their week or month. */
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const pressed = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const monthly = period === '36500';
  const [zoom, setZoom] = useState<Range | null>(null);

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
    const fullEnd = now;
    // The line always starts at the left edge: at the chosen range, or at the first price when that is later.
    const first = buckets.length ? +new Date(buckets[0].start) : fullEnd;
    const fullStart = Math.min(
      Math.max(first, period === '36500' ? 0 : fullEnd - Number(period) * DAY),
      fullEnd - 7 * DAY,
    );
    const start = zoom?.start ?? fullStart;
    const end = zoom?.end ?? fullEnd;
    const visible = buckets.filter((b) => bucketEnd(b.start, monthly) >= start && +new Date(b.start) <= end);
    const vals = (visible.length ? visible : buckets).map((b) => b.value);
    const ticks = vals.length ? ticksFor(Math.min(...vals), Math.max(...vals)) : [0, 1];
    const lo = ticks[0],
      hi = ticks[ticks.length - 1];
    const x = (d: string) => L + ((+new Date(d) - start) / (end - start)) * (W - L - R);
    const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
    const width = end - start;
    const fmt = new Intl.DateTimeFormat(
      'en',
      width <= 100 * DAY
        ? { day: 'numeric', month: 'short', timeZone: 'UTC' }
        : { month: 'short', year: '2-digit', timeZone: 'UTC' },
    );
    return {
      x,
      y,
      ticks,
      lo,
      start,
      end,
      full: { start: fullStart, end: fullEnd },
      xticks: Array.from({ length: 5 }, (_, i) => start + (width * i) / 4),
      fmt,
    };
  }, [buckets, period, now, zoom, monthly]);

  useWheelZoom(svgRef, W, H, {
    pinch: (factor, x) => {
      const across = Math.min(1, Math.max(0, (x - L) / (W - L - R)));
      const dates = { start: geo.start, end: geo.end };
      setZoom(scale(dates, factor, across, geo.full, 7 * DAY));
    },
    pan: (by) => {
      if (!zoom || span(zoom) >= span(geo.full)) return false;
      setZoom(place(zoom.start + (by / (W - L - R)) * span(zoom), span(zoom), geo.full, 7 * DAY));
      return true;
    },
  });

  if (!buckets.length)
    return (
      <div className={s.empty}>
        <p>No dated prices for this watch in this range yet.</p>
        <small>The history grows as new listings are found.</small>
      </div>
    );

  const pts = buckets
    .filter((b) => {
      // Keep the bucket before the window too, so the line can enter from the left.
      const lookback = monthly ? 31 * DAY : 7 * DAY;
      return bucketEnd(b.start, monthly) >= geo.start - lookback && +new Date(b.start) <= geo.end;
    })
    .map((b, i) => ({
      b,
      cx: !zoom && i === 0 ? L : Math.min(W - R, Math.max(L, geo.x(b.start))),
      cy: geo.y(b.value),
    }));
  const last = pts[pts.length - 1];
  // A year of weeks still fits side by side.
  const dabSize = pts.length > 30 ? 3.5 : 6;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(' ');
  // The latest price holds until today; dashed when no newer week or month has a price.
  const held = last && geo.end === now ? `M${last.cx.toFixed(1)},${last.cy.toFixed(1)} H${W - R}` : '';
  const stale = Boolean(last && last.b.start !== bucketStart(new Date(now).toISOString().slice(0, 10), monthly));
  const area = last ? `${line} H${geo.end === now ? W - R : last.cx} V${H - B} H${pts[0].cx} Z` : '';
  /** The points of the drag, the earlier one first whichever way it went, and the change between them. */
  const compare = () => {
    const points = pts.filter((p) => p.b.start === range?.from || p.b.start === range?.to);
    if (points.length < 2) return null;
    // Rounded as they are shown, or the change would sometimes be one off.
    const [before, after] = points.map((p) => Math.round(p.b.value));
    const by = after - before;
    const sign = by < 0 ? '−' : '+';
    return {
      points,
      text: `${sign}${money(Math.abs(by), currency)} (${sign}${Math.abs((by / before) * 100).toFixed(1)}%)`,
      color: by < 0 ? 'text-danger' : 'text-live',
    };
  };
  const compared = compare();
  const h = hover !== null && !compared ? pts[hover] : null;
  const when = (b: Bucket, month: 'long' | 'short') =>
    new Date(b.start + 'T00:00:00Z').toLocaleDateString('en-GB', {
      day: monthly ? undefined : 'numeric',
      month,
      year: 'numeric',
      timeZone: 'UTC',
    });

  function nearest(e: React.MouseEvent<SVGSVGElement>) {
    if (!pts.length) return 0;
    const rect = svgRef.current!.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.cx - vx) < Math.abs(pts[best].cx - vx)) best = i;
    });
    return best;
  }

  return (
    <div className="@container mt-1">
      {/* As tall with a comparison as without, also where that takes two lines. */}
      <div className={s.summary}>
        {zoom && (
          <button type="button" className={ui.textBtn} onClick={() => setZoom(null)}>
            Reset
          </button>
        )}
        {compared ? (
          <>
            <strong className={cn(s.change, compared.color)}>{compared.text}</strong>
            <span className={s.compared}>
              {compared.points.map((p) => `${when(p.b, 'short')} ${money(p.b.value, currency)}`).join(' → ')}
            </span>
          </>
        ) : (
          <span className="leading-[18px]">Median price per {monthly ? 'month' : 'week'}</span>
        )}
      </div>
      <div className={s.chart}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Price history: ${buckets.map((b) => `${b.start} ${money(b.value, currency)}`).join(', ')}`}
          className="touch-none select-none"
          onMouseMove={(e) => pts.length && setHover(nearest(e))}
          onMouseLeave={() => setHover(null)}
          onPointerDown={(e) => {
            if (e.button || e.currentTarget.dataset.pinch || !pts.length) return;
            // Follows the pointer outside the chart too.
            e.currentTarget.setPointerCapture(e.pointerId);
            pressed.current = pts[nearest(e)].b.start;
            setRange(null);
          }}
          onPointerMove={(e) => {
            if (pressed.current === null || e.currentTarget.dataset.pinch || !pts.length) return;
            const to = pts[nearest(e)].b.start;
            setRange(to === pressed.current ? null : { from: pressed.current, to });
          }}
          // Let go, or the finger scrolls the page instead.
          onLostPointerCapture={() => {
            pressed.current = null;
            setRange(null);
          }}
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
              <text x={L - 10} y={geo.y(t) + 4} textAnchor="end" className={chart.axis}>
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
              className={chart.axis}
            >
              {i === 4 && geo.end === now ? 'Today' : geo.fmt.format(t)}
            </text>
          ))}
          {pts.length === 0 && (
            <text x={(L + W - R) / 2} y={H / 2} textAnchor="middle" className="fill-muted text-[14px]">
              No prices in this range. Zoom out to see more.
            </text>
          )}
          {area && <path d={area} fill="url(#history-fill)" />}
          {line && (
            <g fill="none" stroke="var(--color-live)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
              <path d={line} />
              <path d={held} strokeDasharray={stale ? '2 6' : undefined} />
            </g>
          )}
          {pts.map((p, i) => (
            <Mark
              key={p.b.start}
              kind="live"
              color="var(--color-live)"
              cx={p.cx}
              cy={p.cy}
              r={dabSize}
              raised={hover === i && !compared}
              seed={p.b.start}
            />
          ))}
          {h && (
            <line
              x1={h.cx}
              x2={h.cx}
              y1={T}
              y2={H - B}
              stroke="var(--color-ink-2)"
              strokeDasharray="3 4"
              opacity="0.5"
              pointerEvents="none"
            />
          )}
          {compared && (
            <g pointerEvents="none" className={compared.color}>
              <rect
                x={compared.points[0].cx}
                y={T}
                width={compared.points[1].cx - compared.points[0].cx}
                height={H - T - B}
                fill="currentColor"
                opacity="0.1"
              />
              {compared.points.map((p) => (
                <g key={p.b.start}>
                  <line x1={p.cx} x2={p.cx} y1={T} y2={H - B} stroke="currentColor" strokeDasharray="3 4" />
                  <Mark kind="live" color="currentColor" cx={p.cx} cy={p.cy} r={7.5} seed={p.b.start} />
                </g>
              ))}
            </g>
          )}
          <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" />
        </svg>
        {h && (
          <div
            className={cn(chart.tip, s.tip, h.cx > W * 0.62 && chart.tipLeft)}
            style={{ left: `${(h.cx / W) * 100}%`, top: `${(h.cy / H) * 100}%` }}
          >
            <span className={cn(chart.tipKind, 'font-semibold text-ink-2')}>
              {monthly ? '' : 'Week of '}
              {when(h.b, monthly ? 'long' : 'short')}
            </span>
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
