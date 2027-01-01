'use client';
import { useId, useRef, useState, useLayoutEffect } from 'react';
import { ArrowUpRight, Calendar, RotateCcw, Maximize2, Minimize2 } from 'lucide-react';
import { yearChoices, yearColumns, yearRange } from '../../lib/chart-years';
import { money } from '../../lib/market';
import { KindIcon, kindStyle, Mark, type ChartKind } from '../paint/mark';
import InfoTip from '../ui/info-tip';
import { cn } from '../ui/styles';
import { Tabs } from '../ui/tabs';
import { holds, niceTicks, place, scale, span, type Range } from './chart-range';
import ScatterFilter, { nothingHidden } from './scatter-filter';
import { chart, priceScatter as s } from './styles';
import { chartPoint, useWheelZoom } from './use-wheel-zoom';
import ZoomControl from './zoom-control';
import { Modal } from '../ui/modal';

export type ChartPoint = {
  id: string;
  date: string;
  price: number;
  kind: ChartKind;
  title: string;
  url?: string;
  source: string;
  country: string;
  undated?: boolean;
};

/** Distinct source colours, assigned by how many prices each source has (most first). */
const SOURCE_PALETTE = [
  '#3f6fb0',
  '#d0772f',
  '#2f7d57',
  '#7b5ea7',
  '#c0392b',
  '#c9a227',
  '#2a9d9f',
  '#c25b8a',
  '#6b7a2f',
  '#8a5a3c',
  '#4a5560',
  '#e07b5f',
];
const sourceColors = (names: string[]) =>
  Object.fromEntries(names.map((n, i) => [n, SOURCE_PALETTE[i % SOURCE_PALETTE.length]]));

const W = 900,
  WIDE_H = 330,
  PHONE_H = 540,
  WIDE_OPEN_H = 520,
  PHONE_OPEN_H = 250,
  L = 74,
  R = 18,
  T = 18,
  B = 36;
const DAY = 86_400_000;
const MIN_SPAN = 7 * DAY;
// The narrowest column, in chart units, that still fits a year under it.
const YEAR_LABEL = 36;
type Zoom = { dates?: Range; price?: Range; pastYear?: boolean };
const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);

/** What the card next to a dot says about its listing. */
function PointFacts({ point, color, currency }: { point: ChartPoint; color: string; currency: string }) {
  return (
    <>
      <span className={chart.tipKind} style={{ color }}>
        <KindIcon kind={point.kind} color={color} /> {point.source} · {kindStyle[point.kind].label}
      </span>
      <strong>{money(point.price, currency)}</strong>
      <p>{point.title}</p>
      <small>
        {point.country} ·{' '}
        {point.undated
          ? 'date unknown'
          : `${point.kind === 'confirmed-sale' ? 'auction ended' : 'observed / listed'} ${point.date}`}
      </small>
      {point.url && (
        <a href={point.url} target="_blank" rel="noreferrer">
          Go to listing <ArrowUpRight size={13} />
        </a>
      )}
    </>
  );
}

type Props = {
  title: string;
  titleId: string;
  points: ChartPoint[];
  currency: string;
  period: string;
  marketPrice: number | null;
};

/** Every listing as a dot by its date and price. Both scales zoom and move; a dot opens its listing. */
export default function PriceScatter({ title, titleId, points, currency, period, marketPrice }: Props) {
  const [now] = useState(() => Date.now());
  const [hidden, setHidden] = useState(nothingHidden);
  const [hover, setHover] = useState<ChartPoint | null>(null);
  const [zoom, setZoom] = useState<(Zoom & { period: string }) | null>(null);
  const [phone, setPhone] = useState(false);
  const [open, setOpen] = useState(false);
  const [turned, setTurned] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; dates: Range; price: Range; moved: boolean } | null>(null);
  const yearId = useId();
  const H = open ? (phone ? PHONE_OPEN_H : WIDE_OPEN_H) : phone ? PHONE_H : WIDE_H;

  useLayoutEffect(() => {
    const phoneMq = matchMedia('(max-width: 760px)');
    const turnMq = matchMedia('(orientation: portrait)');
    const apply = () => {
      setPhone(phoneMq.matches);
      setTurned(open && phoneMq.matches && turnMq.matches);
    };
    apply();
    phoneMq.addEventListener('change', apply);
    turnMq.addEventListener('change', apply);
    return () => {
      phoneMq.removeEventListener('change', apply);
      turnMq.removeEventListener('change', apply);
    };
  }, [open]);

  // Only listings without a known listing date go in the "For sale now" column beside the timeline.
  const inBand = (p: ChartPoint) => (p.kind === 'live' || p.kind === 'similar') && (p.undated || p.date > isoDay(now));

  const oldest = Math.min(...points.filter((p) => !inBand(p)).map((p) => +new Date(p.date)), now) - 7 * DAY;
  const chosen: Range = {
    start: period === '36500' ? Math.min(oldest, now - 30 * DAY) : now - Number(period) * DAY,
    end: now,
  };
  // Choosing another time range starts again from that range.
  const zoomed = zoom?.period === period && (zoom.dates || zoom.price) ? zoom : null;
  const change = (next: Zoom) => {
    setHover(null);
    setZoom({ ...zoomed, ...next, period });
  };
  const dates = zoomed?.dates || chosen;
  const { start, end } = dates;
  const allDates: Range = { start: Math.min(oldest, chosen.start), end: now };
  // What is for sale now says nothing about a past year, and would stretch its price scale.
  const BAND = points.some(inBand) && !(zoomed?.pastYear && end < now) ? 150 : 0;
  const plotEnd = W - R - (BAND ? BAND + 14 : 0);

  const years = yearChoices(points.filter((p) => !inBand(p)).map((p) => p.date));
  const datesOf = (year: string) => {
    if (year === 'all') return allDates;
    const r = yearRange(Number(year), allDates);
    return place(r.start, span(r), allDates, MIN_SPAN);
  };
  const yearTabs: [string, string][] = [['all', 'All years'], ...years.map((y): [string, string] => [`${y}`, `${y}`])];
  const shownYear = yearTabs.find(([y]) => datesOf(y).start === start && datesOf(y).end === end)?.[0] ?? '';

  const count = (key: (p: ChartPoint) => string, list: ChartPoint[]) => {
    const n = new Map<string, number>();
    for (const p of list) n.set(key(p), (n.get(key(p)) || 0) + 1);
    return n;
  };
  const sources = [...count((p) => p.source, points)].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  const colors = sourceColors(sources);
  const colorOf = (p: ChartPoint) => colors[p.source];
  const visible = (p: ChartPoint) => !hidden.sources.has(p.source) && !hidden.kinds.has(p.kind);
  const dated = points.filter((p) => (inBand(p) ? BAND > 0 : p.date >= isoDay(start) && p.date <= isoDay(end)));

  // The price scale fits the visible dots until it is zoomed.
  const market = marketPrice !== null ? [marketPrice] : [];
  const prices = [...dated.filter(visible).map((p) => p.price), ...market];
  const fitted = prices.length ? niceTicks(Math.min(...prices), Math.max(...prices)) : [0, 1];
  const price = zoomed?.price || { start: fitted[0], end: fitted[fitted.length - 1] };
  const allPrices: Range = {
    start: 0,
    end: Math.max(price.end, ...points.map((p) => p.price * 1.25)),
  };
  const minPrices = allPrices.end * 0.02;
  const ticks = zoomed?.price ? niceTicks(price.start, price.end).filter((t) => holds(price, t)) : fitted;

  // Zooming keeps today, or else the middle, in place; for prices it keeps the market price in place.
  const zoomDates = (factor: number, at = end === now ? 1 : 0.5) => scale(dates, factor, at, allDates, MIN_SPAN);
  const zoomPrice = (
    factor: number,
    at = marketPrice !== null && holds(price, marketPrice) ? (marketPrice - price.start) / span(price) : 0.5,
  ) => scale(price, factor, at, allPrices, minPrices);

  useWheelZoom(svgRef, W, H, {
    pinch: (factor, x, y, prices) => {
      const across = Math.min(1, Math.max(0, (x - L) / (plotEnd - L)));
      const up = Math.min(1, Math.max(0, 1 - (y - T) / (H - T - B)));
      change(prices ? { price: zoomPrice(factor, up) } : { dates: zoomDates(factor, across) });
    },
    pan: (by) => {
      if (span(dates) >= span(allDates)) return false;
      setHover(null);
      // From the newest state: several of these can come between two renders.
      setZoom((z) => {
        const last = z?.period === period ? z : null;
        const from = last?.dates || chosen;
        const start = from.start + (by / (plotEnd - L)) * span(from);
        return { ...last, dates: place(start, span(from), allDates, MIN_SPAN), period };
      });
      return true;
    },
  });

  const inView = zoomed?.price ? dated.filter((p) => holds(price, p.price)) : dated;
  const perSource = count((p) => p.source, inView);
  const perKind = count((p) => p.kind, inView);
  const shown = inView.filter(visible);
  const allKinds = (Object.keys(kindStyle) as ChartKind[]).filter((k) => points.some((p) => p.kind === k));

  const yOf = (v: number) => T + (1 - (v - price.start) / (span(price) || 1)) * (H - T - B);
  const dateFormat = new Intl.DateTimeFormat('en', {
    ...(span(dates) <= 150 * DAY ? { day: 'numeric', month: 'short' } : { month: 'short', year: 'numeric' }),
    timeZone: 'UTC',
  });
  const xAt = (t: number) => L + ((t - start) / span(dates)) * (plotEnd - L);
  const perYear = span(dates) > 2 * 365 * DAY;
  const xticks = perYear ? [] : Array.from({ length: 5 }, (_, i) => start + (span(dates) * i) / 4);
  const columns = perYear ? yearColumns(dates) : [];
  // With very many years only every second, third… one is named.
  const nameEvery = Math.ceil(YEAR_LABEL / ((365 * DAY * (plotEnd - L)) / span(dates)));

  // Saved prices sit on the timeline (same-day points nudged apart); live ones are spread across the band.
  const sameDay = new Map<string, number>();
  let liveIndex = 0;
  const placed = shown.map((p) => {
    if (inBand(p)) {
      const frac = (liveIndex++ * 0.61803) % 1;
      return { p, cx: W - R - BAND + 14 + frac * (BAND - 28), cy: yOf(p.price) };
    }
    const n = sameDay.get(p.date) || 0;
    sameDay.set(p.date, n + 1);
    const offset = n === 0 ? 0 : (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 5;
    return { p, cx: Math.min(plotEnd - 4, Math.max(L + 4, xAt(+new Date(p.date)) + offset)), cy: yOf(p.price) };
  });
  const hovered = hover && placed.find((d) => d.p.id === hover.id);

  const reset = (
    <button
      type="button"
      className={s.reset}
      aria-label="Reset"
      disabled={!zoomed}
      onClick={() => {
        setHover(null);
        setZoom(null);
      }}
    >
      <RotateCcw size={16} strokeWidth={2.2} aria-hidden />
    </button>
  );
  const zooms = (
    <>
      <ZoomControl
        label="Date"
        onZoom={(factor) => change({ dates: zoomDates(factor) })}
        canZoomIn={span(dates) > MIN_SPAN}
        canZoomOut={span(dates) < span(allDates)}
      />
      <ZoomControl
        label="Price"
        onZoom={(factor) => change({ price: zoomPrice(factor) })}
        canZoomIn={span(price) > minPrices}
        canZoomOut={span(price) < span(allPrices)}
      />
    </>
  );
  const yearPhone = years.length > 0 && (
    <div className={s.yearPhone}>
      <label className={s.yearIcon}>
        <span className="sr-only">Year</span>
        <Calendar size={16} strokeWidth={2.2} aria-hidden />
        <select
          id={yearId}
          className={s.yearSelect}
          aria-label="Year"
          value={shownYear}
          onChange={(e) => {
            const year = e.target.value;
            if (!year) return;
            change({ dates: datesOf(year), price: undefined, pastYear: datesOf(year).end < now });
          }}
        >
          {!shownYear && <option value="">Year</option>}
          {yearTabs.map(([year, label]) => (
            <option key={year} value={year}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
  const filter = (
    <ScatterFilter
      hidden={hidden}
      onChange={setHidden}
      sources={sources.map((name) => ({ name, color: colors[name], count: perSource.get(name) || 0 }))}
      kinds={allKinds.map((kind) => ({ kind, count: perKind.get(kind) || 0 }))}
    />
  );
  const tip = (
    <InfoTip label="How to use the graph" className="">
      Click a dot to open that listing. Drag to move around, pinch to zoom the dates
      <span className="pointer-coarse:hidden">
        , scroll left or right for older or newer dates, and hold Ctrl while you pinch or scroll to zoom the price
      </span>
      .
    </InfoTip>
  );

  const view = (
    <div onMouseLeave={() => setHover(null)}>
      <div className={s.toolbar}>
        <h2 id={open ? undefined : titleId} className={s.title}>
          {title}
        </h2>
        <div className={s.corner}>
          {filter}
          {open ? (
            <button type="button" className={s.expand} aria-label="Close larger graph" onClick={() => setOpen(false)}>
              <Minimize2 size={16} strokeWidth={2.2} aria-hidden />
            </button>
          ) : (
            <button type="button" className={s.expand} aria-label="Open larger graph" onClick={() => setOpen(true)}>
              <Maximize2 size={16} strokeWidth={2.2} aria-hidden />
            </button>
          )}
          {tip}
        </div>
      </div>
      <div className={s.yearRow}>
        {years.length > 0 && (
          <Tabs
            label="Year"
            size="sm"
            items={yearTabs}
            value={shownYear}
            // The price scale fits itself to the chosen year.
            onChange={(year) => change({ dates: datesOf(year), price: undefined, pastYear: datesOf(year).end < now })}
            className={s.years}
          />
        )}
        {yearPhone}
        <div className={s.zooms}>
          {reset}
          {zooms}
        </div>
      </div>
      <div className={s.chart}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          className={s.svg}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            const at = chartPoint(e.currentTarget, e.clientX, e.clientY, W, H);
            drag.current = { x: at.x, y: at.y, dates, price, moved: false };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.buttons || e.currentTarget.dataset.pinch) return;
            const at = chartPoint(e.currentTarget, e.clientX, e.clientY, W, H);
            const dx = at.x - d.x,
              dy = at.y - d.y;
            if (!d.moved && Math.hypot(dx, dy) < 5) return;
            if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
            d.moved = true;
            const left = d.dates.start - (dx / (plotEnd - L)) * span(d.dates);
            const bottom = d.price.start + (dy / (H - T - B)) * span(d.price);
            change({
              dates: place(left, span(d.dates), allDates, MIN_SPAN),
              // A price scale that still fits itself to the dots only moves sideways.
              price: zoomed?.price && place(bottom, span(d.price), allPrices, minPrices),
            });
          }}
          onClickCapture={(e) => {
            // The end of a drag is not a click on the listing under the pointer.
            if (drag.current?.moved) e.preventDefault();
            drag.current = null;
          }}
          aria-label={`Price chart with ${shown.length} listings and observations`}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={yOf(t)} y2={yOf(t)} className="stroke-line-2" />
              <text x={L - 10} y={yOf(t) + 4} textAnchor="end" className={chart.axis}>
                {money(t, currency)}
              </text>
            </g>
          ))}
          {columns.map((c, i) => {
            const from = xAt(c.start);
            const width = xAt(c.end) - from;
            return (
              <g key={c.year}>
                {i > 0 && <line x1={from} x2={from} y1={T} y2={H - B} className="stroke-line" />}
                {(columns.length - 1 - i) % nameEvery === 0 && (nameEvery > 1 || width >= YEAR_LABEL) && (
                  <text x={from + width / 2} y={H - 10} textAnchor="middle" className={chart.axis}>
                    {c.year}
                  </text>
                )}
              </g>
            );
          })}
          {xticks.map((t, i) => (
            <text
              key={t}
              x={L + ((plotEnd - L) * i) / 4}
              y={H - 10}
              textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
              className={chart.axis}
            >
              {i === 4 && end === now ? 'Today' : dateFormat.format(t)}
            </text>
          ))}
          {BAND > 0 && (
            <g>
              <rect
                x={W - R - BAND}
                y={T - 8}
                width={BAND}
                height={H - T - B + 16}
                rx={10}
                fill="rgba(47,125,87,0.06)"
                stroke="rgba(47,125,87,0.25)"
                strokeDasharray="3 4"
              />
              <text
                x={W - R - BAND / 2}
                y={H - 10}
                textAnchor="middle"
                className={cn(chart.axis, 'fill-live font-semibold')}
              >
                For sale now
              </text>
            </g>
          )}
          {marketPrice !== null && holds(price, marketPrice) && (
            <line x1={L} x2={W - R} y1={yOf(marketPrice)} y2={yOf(marketPrice)} className={s.marketLine} />
          )}
          {shown.length === 0 && (
            <text x={(L + plotEnd) / 2} y={H / 2} textAnchor="middle" className="fill-muted text-[14px]">
              {inView.length ? 'No listings match the filter.' : 'No listings in this range. Zoom out to see more.'}
            </text>
          )}
          {placed.map(({ p, cx, cy }) => {
            const dot = (
              <Mark
                kind={p.kind}
                color={colorOf(p)}
                cx={cx}
                cy={cy}
                r={p.kind === 'similar' ? 6.5 : 7.5}
                raised={hover?.id === p.id}
                seed={p.id}
              />
            );
            const label = `${p.title}: ${money(p.price, currency)} · ${p.source} · ${p.date}`;
            return p.url ? (
              <a
                key={p.id}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                // Hundreds of dots would trap the Tab key; the table below has the same listings.
                tabIndex={-1}
                aria-label={`${label}. Open listing`}
                onMouseEnter={() => setHover(p)}
                onFocus={() => setHover(p)}
                className={s.dot}
              >
                <circle cx={cx} cy={cy} r={13} fill="transparent" />
                {dot}
              </a>
            ) : (
              <g
                key={p.id}
                tabIndex={-1}
                aria-label={label}
                onMouseEnter={() => setHover(p)}
                onFocus={() => setHover(p)}
                className={s.dot}
              >
                <circle cx={cx} cy={cy} r={13} fill="transparent" />
                {dot}
              </g>
            );
          })}
          {marketPrice !== null && holds(price, marketPrice) && (
            // Over the dots, with a white edge to keep it readable.
            <text x={L + 6} y={yOf(marketPrice) - 6} className={s.marketLabel}>
              Market price {money(marketPrice, currency)}
            </text>
          )}
        </svg>
        {hovered && (
          <div
            className={cn(chart.tip, hovered.cx > W * 0.62 && chart.tipLeft)}
            style={{ left: `${(hovered.cx / W) * 100}%`, top: `${(hovered.cy / H) * 100}%` }}
          >
            <PointFacts point={hovered.p} color={colorOf(hovered.p)} currency={currency} />
          </div>
        )}
      </div>
    </div>
  );

  if (!open) return view;
  return (
    <>
      <div>
        <div className={s.toolbar}>
          <h2 id={titleId} className={s.title}>
            {title}
          </h2>
        </div>
        <div className={s.opened} style={{ aspectRatio: `${W} / ${phone ? PHONE_H : WIDE_H}` }} />
      </div>
      <Modal
        label={title}
        className={cn(s.dialog, phone && !turned && s.dialogPhone, turned && s.dialogTurn)}
        onClose={() => setOpen(false)}
      >
        {view}
      </Modal>
    </>
  );
}
