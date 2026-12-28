import { cn } from '../ui/styles';
import { DAB_RADIUS, dabs, type Dab } from './paint-dabs';

export type ChartKind = 'live' | 'similar' | 'asking' | 'confirmed-sale' | 'sold-asking';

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
