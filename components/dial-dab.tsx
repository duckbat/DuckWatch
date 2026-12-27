import { useId } from 'react';
import { stroke } from './paint-dabs';
import { KindIcon } from './price-scatter';
import { cn } from './ui';

/** Paint colors for the dial names the catalog uses. */
const dialColors: Record<string, string> = {
  black: '#16181a',
  white: '#f4f4f0',
  blue: '#234a8c',
  green: '#1f5c3d',
  silver: '#c3c7cb',
  grey: '#7d8288',
  champagne: '#d8c39a',
  brown: '#6b4a33',
  pink: '#e8b4c0',
  purple: '#5d3a78',
  red: '#a3262a',
  orange: '#db7a2c',
  yellow: '#e4c44c',
  salmon: '#f1a58b',
  turquoise: '#3fb3b0',
  beige: '#d9cbb0',
  ivory: '#f1ead6',
  slate: '#4b5661',
  rhodium: '#8f9499',
  anthracite: '#3a3d40',
  cream: '#efe5cc',
  coral: '#ef7f69',
};

export const dialColor = (dial?: string | null) => (dial && dialColors[dial]) || '#bbb';

/** A dab of paint in the color of a dial. */
export default function DialDab({ color, className }: { color: string; className?: string }) {
  return <KindIcon kind="live" color={color} seed={color} className={className} />;
}

/** Until the brush is done. A little more than in --animate-brush: work on the page would hold up its end. */
export const PAINT_MS = 680;

/** A brush stroke in the colors of one or more dials, from left to right. It paints itself when it appears. */
export function DialStroke({ colors, className }: { colors: string[]; className?: string }) {
  const mix = useId();
  return (
    <span className={cn('block animate-brush motion-reduce:animate-none', className)} aria-hidden>
      <svg viewBox="-38 -22 76 44" className="block size-full">
        <linearGradient id={mix} x1="0" y1="0" x2="1" y2="0">
          {/* Each color holds for most of its part, then runs into the next. */}
          {colors.flatMap((color, i) =>
            [0.15, 0.85].map((at) => <stop key={color + at} offset={(i + at) / colors.length} stopColor={color} />),
          )}
        </linearGradient>
        <path d={stroke.outline} fill={`url(#${mix})`} />
        <image href={stroke.light} x="-38" y="-22" width="76" height="44" />
      </svg>
    </span>
  );
}
