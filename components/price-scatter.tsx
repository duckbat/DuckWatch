'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Minus, Plus, RotateCcw } from 'lucide-react';
import { yearChoices, yearColumns, yearRange } from '../lib/chart-years';
import { money } from '../lib/market';
import FilterMenu, { CheckOption, filterLegend } from './filter-menu';
import InfoTip from './info-tip';
import { DAB_RADIUS, dabs, type Dab } from './paint-dabs';
import { Tabs } from './tabs';
import { cn, ui } from './ui';

const point =
  'cursor-pointer outline-none [&:focus-visible_path]:stroke-ink [&:focus-visible_path]:[stroke-width:14] [&:focus-visible_path]:[paint-order:stroke]';

export type ChartKind = 'live' | 'similar' | 'asking' | 'confirmed-sale' | 'sold-asking';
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

/** The dot's colour is its source; its shape says what kind of price it is. */
export const kindStyle: Record<
  ChartKind,
  { label: string; shape: 'circle' | 'diamond'; hollow?: boolean; faded?: boolean }
> = {
  live: { label: 'Asking', shape: 'circle' },
  asking: { label: 'Asking (last observed)', shape: 'circle', faded: true },
  'confirmed-sale': { label: 'Reported sale', shape: 'diamond' },
  'sold-asking': { label: 'Sold · last asked', shape: 'diamond', hollow: true },
  similar: { label: 'Similar / unverified', shape: 'circle', hollow: true },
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

type MarkProps = {
  kind: ChartKind;
  color: string;
  cx: number;
  cy: number;
  r: number;
  raised?: boolean;
  /** Any text; the same one always gets the same dab. */
  seed?: string;
};

/** A dab of paint. */
export function Mark({ kind, color, cx, cy, r, raised, seed = '' }: MarkProps) {
  const { shape, hollow, faded } = kindStyle[kind];
  const choice: Dab[] =
    shape === 'diamond' ? (hollow ? dabs.diamondRing : dabs.diamond) : hollow ? dabs.ring : dabs.round;
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  const { outline, light } = choice[sum % choice.length];
  return (
    <g transform={`translate(${cx} ${cy}) scale(${r / DAB_RADIUS})`} opacity={faded ? 0.5 : undefined}>
      <g className={cn('transition-transform duration-[120ms]', raised && 'scale-[1.35]')}>
        <path d={outline} fill={color} fillRule="evenodd" />
        <image href={light} x={-50} y={-50} width={100} height={100} />
      </g>
    </g>
  );
}

/** The same mark at legend size, neutral by default (shapes explain the price type; the source list explains colours). */
export function KindIcon({
  kind,
  color = 'var(--color-ink-2)',
  seed,
  className,
}: Pick<MarkProps, 'kind' | 'seed'> & { color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4 shrink-0', className)} aria-hidden>
      <Mark kind={kind} color={color} cx={8} cy={8} r={6} seed={seed} />
    </svg>
  );
}

const W = 900,
  H = 330,
  L = 74,
  R = 18,
  T = 18,
  B = 36;
const DAY = 86_400_000;
const MIN_SPAN = 7 * DAY;
// The narrowest column, in chart units, that still fits a year under it.
const YEAR_LABEL = 36;
const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);
function niceTicks(min: number, max: number, count = 5) {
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
type Range = { start: number; end: number };
type Zoom = { dates?: Range; price?: Range; pastYear?: boolean };
const span = (r: Range) => r.end - r.start;
const holds = (r: Range, v: number) => v >= r.start && v <= r.end;

/** A range of this width from `start`, kept inside the limits. */
function place(start: number, width: number, limit: Range, min: number): Range {
  const w = Math.min(Math.max(width, min), span(limit));
  const from = Math.min(Math.max(start, limit.start), limit.end - w);
  return { start: from, end: from + w };
}
/** factor < 1 zooms in; `at` is the point that stays put (0 = start, 1 = end). */
const scale = (r: Range, factor: number, at: number, limit: Range, min: number) =>
  place(r.start + span(r) * at * (1 - factor), span(r) * factor, limit, min);

function ZoomControl({
  label,
  onZoom,
  canZoomIn,
  canZoomOut,
}: {
  label: string;
  onZoom: (factor: number) => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
}) {
  const button =
    'grid h-full w-9 place-items-center rounded-full hover:text-accent-text disabled:opacity-40 disabled:hover:text-ink';
  return (
    <div
      role="group"
      aria-label={`Zoom ${label.toLowerCase()}`}
      className="flex h-11 flex-row-reverse items-center text-ink"
    >
      <button
        className={button}
        aria-label={`Zoom in on ${label.toLowerCase()}`}
        disabled={!canZoomIn}
        onClick={() => onZoom(0.5)}
      >
        <Plus size={18} strokeWidth={2.2} />
      </button>
      <span className="text-[14px] font-medium">{label}</span>
      <button
        className={button}
        aria-label={`Zoom out on ${label.toLowerCase()}`}
        disabled={!canZoomOut}
        onClick={() => onZoom(2)}
      >
        <Minus size={18} strokeWidth={2.2} />
      </button>
    </div>
  );
}

export default function PriceScatter({
  title,
  titleId,
  points,
  currency,
  period,
  marketPrice,
}: {
  title: string;
  titleId: string;
  points: ChartPoint[];
  currency: string;
  period: string;
  marketPrice: number | null;
}) {
  const [now] = useState(() => Date.now());
  const [hidden, setHidden] = useState<Set<ChartKind>>(new Set());
  const [hiddenSources, setHiddenSources] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<ChartPoint | null>(null);
  const [zoom, setZoom] = useState<(Zoom & { period: string }) | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; dates: Range; price: Range; moved: boolean } | null>(null);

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
  const visible = (p: ChartPoint) => !hiddenSources.has(p.source) && !hidden.has(p.kind);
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

  const wheel = useRef({
    pinch: (_factor: number, _x: number, _y: number, _prices: boolean) => {},
    /** Moves the dates by this many chart units; false when they all fit already. */
    pan: (_by: number): boolean => false,
  });
  useEffect(() => {
    wheel.current.pinch = (factor, x, y, prices) => {
      const across = Math.min(1, Math.max(0, (x - L) / (plotEnd - L)));
      const up = Math.min(1, Math.max(0, 1 - (y - T) / (H - T - B)));
      change(prices ? { price: zoomPrice(factor, up) } : { dates: zoomDates(factor, across) });
    };
    wheel.current.pan = (by) => {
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
    };
  });
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    // Browsers report a trackpad pinch as a wheel turn with Ctrl held, so only the keyboard tells if Ctrl is really down.
    let held = false;
    const onKey = (e: KeyboardEvent) => {
      held = e.ctrlKey || e.metaKey;
    };
    const onBlur = () => {
      held = false;
    };
    const onWheel = (e: WheelEvent) => {
      const box = svg.getBoundingClientRect();
      if (!e.ctrlKey && !e.metaKey) {
        // Sideways only, and not while the page is being scrolled. Otherwise the browser would go back a page.
        const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.cancelable;
        if (sideways && wheel.current.pan((e.deltaX / box.width) * W)) e.preventDefault();
        return;
      }
      e.preventDefault();
      wheel.current.pinch(
        Math.exp(Math.max(-50, Math.min(50, e.deltaY)) / 100),
        ((e.clientX - box.left) / box.width) * W,
        ((e.clientY - box.top) / box.height) * H,
        held,
      );
    };
    addEventListener('keydown', onKey);
    addEventListener('keyup', onKey);
    addEventListener('blur', onBlur);
    // React listens to wheel events passively, which cannot stop the browser from zooming the whole page.
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', onBlur);
      svg.removeEventListener('wheel', onWheel);
    };
  }, []);

  const inView = zoomed?.price ? dated.filter((p) => holds(price, p.price)) : dated;
  const perSource = count((p) => p.source, inView);
  const perKind = count((p) => p.kind, inView);
  const shown = inView.filter(visible);
  /** The set with this item added, or removed when it was in it. */
  const flip = <T,>(set: Set<T>, item: T) => {
    const next = new Set(set);
    if (!next.delete(item)) next.add(item);
    return next;
  };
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

  return (
    <div onMouseLeave={() => setHover(null)}>
      <div className="relative mb-4 flex flex-wrap items-center gap-2">
        <h2 id={titleId} className="m-0 mr-auto text-[22px]">
          {title}
        </h2>
        <div className="flex gap-2 max-[640px]:order-last max-[640px]:-mr-2.5 max-[640px]:w-full max-[640px]:justify-end">
          <button
            type="button"
            className={ui.button}
            disabled={!zoomed}
            onClick={() => {
              setHover(null);
              setZoom(null);
            }}
          >
            <RotateCcw size={17} strokeWidth={2.2} aria-hidden />
            Reset
          </button>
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
        </div>
        <FilterMenu
          active={Number(hiddenSources.size > 0) + Number(hidden.size > 0)}
          panelClassName="w-full min-[761px]:w-[400px]"
        >
          <button
            type="button"
            className={cn(ui.textBtn, 'absolute top-[18px] right-5')}
            aria-label="Reset filters"
            disabled={!hiddenSources.size && !hidden.size}
            onClick={() => {
              setHiddenSources(new Set());
              setHidden(new Set());
            }}
          >
            <RotateCcw size={13} aria-hidden />
            Reset
          </button>
          <fieldset className="m-0 border-0 p-0">
            <legend className={filterLegend}>Source</legend>
            {sources.map((name) => (
              <div key={name} className="flex items-center gap-3">
                <CheckOption checked={!hiddenSources.has(name)} onChange={() => setHiddenSources((h) => flip(h, name))}>
                  <KindIcon kind="live" color={colors[name]} />
                  <span className="min-w-0 truncate">{name}</span>
                  <small className="text-muted">{perSource.get(name) || 0}</small>
                </CheckOption>
                {sources.length > 1 && (
                  <button
                    type="button"
                    className={ui.textBtn}
                    aria-label={`Show only ${name}`}
                    onClick={() => setHiddenSources(new Set(sources.filter((n) => n !== name)))}
                  >
                    Only
                  </button>
                )}
              </div>
            ))}
          </fieldset>
          <fieldset className="m-0 mt-4 border-0 p-0">
            <legend className={filterLegend}>Type</legend>
            {allKinds.map((k) => (
              <CheckOption key={k} checked={!hidden.has(k)} onChange={() => setHidden((h) => flip(h, k))}>
                <KindIcon kind={k} />
                {kindStyle[k].label}
                <small className="text-muted">{perKind.get(k) || 0}</small>
              </CheckOption>
            ))}
          </fieldset>
        </FilterMenu>
        <InfoTip label="How to use the graph" className="-mr-2">
          Click a dot to open that listing. Drag to move around
          <span className="pointer-coarse:hidden">
            , scroll left or right for older or newer dates, pinch to zoom the dates, and hold Ctrl while you pinch or
            scroll to zoom the price
          </span>
          .
        </InfoTip>
      </div>
      {years.length > 0 && (
        <Tabs
          label="Year"
          size="sm"
          items={yearTabs}
          value={shownYear}
          // The price scale fits itself to the chosen year.
          onChange={(year) => change({ dates: datesOf(year), price: undefined, pastYear: datesOf(year).end < now })}
          className="mb-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        />
      )}
      <div className="relative [&>svg]:block [&>svg]:h-auto [&>svg]:w-full [&>svg]:overflow-visible">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          className="cursor-grab touch-pan-y select-none active:cursor-grabbing"
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, dates, price, moved: false };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.buttons) return;
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            if (!d.moved && Math.hypot(dx, dy) < 5) return;
            if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
            d.moved = true;
            const unit = W / e.currentTarget.getBoundingClientRect().width;
            const left = d.dates.start - ((dx * unit) / (plotEnd - L)) * span(d.dates);
            const bottom = d.price.start + ((dy * unit) / (H - T - B)) * span(d.price);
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
              <text x={L - 10} y={yOf(t) + 4} textAnchor="end" className={ui.axis}>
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
                  <text x={from + width / 2} y={H - 10} textAnchor="middle" className={ui.axis}>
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
              className={ui.axis}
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
                className={cn(ui.axis, 'fill-live font-semibold')}
              >
                For sale now
              </text>
            </g>
          )}
          {marketPrice !== null && holds(price, marketPrice) && (
            <line
              x1={L}
              x2={W - R}
              y1={yOf(marketPrice)}
              y2={yOf(marketPrice)}
              className="stroke-live opacity-80 [stroke-dasharray:5_5] [stroke-width:1.5]"
            />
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
                className={point}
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
                className={point}
              >
                <circle cx={cx} cy={cy} r={13} fill="transparent" />
                {dot}
              </g>
            );
          })}
          {marketPrice !== null && holds(price, marketPrice) && (
            // Over the dots, with a white edge to keep it readable.
            <text
              x={L + 6}
              y={yOf(marketPrice) - 6}
              className="pointer-events-none fill-live stroke-white text-xs font-semibold [paint-order:stroke] [stroke-linejoin:round] [stroke-width:4]"
            >
              Market price {money(marketPrice, currency)}
            </text>
          )}
        </svg>
        {hovered && (
          <div
            className={cn(ui.chartTip, hovered.cx > W * 0.62 && ui.chartTipLeft)}
            style={{ left: `${(hovered.cx / W) * 100}%`, top: `${(hovered.cy / H) * 100}%` }}
          >
            <span className={ui.tipKind} style={{ color: colorOf(hovered.p) }}>
              <KindIcon kind={hovered.p.kind} color={colorOf(hovered.p)} /> {hovered.p.source} ·{' '}
              {kindStyle[hovered.p.kind].label}
            </span>
            <strong>{money(hovered.p.price, currency)}</strong>
            <p>{hovered.p.title}</p>
            <small>
              {hovered.p.country} ·{' '}
              {hovered.p.undated
                ? 'date unknown'
                : `${hovered.p.kind === 'confirmed-sale' ? 'auction ended' : 'observed / listed'} ${hovered.p.date}`}
            </small>
            {hovered.p.url && (
              <a href={hovered.p.url} target="_blank" rel="noreferrer">
                Go to listing <ArrowUpRight size={13} />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
