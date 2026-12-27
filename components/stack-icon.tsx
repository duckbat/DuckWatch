import { cn } from './ui';

// Where each square goes in the pile, bottom one first; the last two lie on each other.
const squares = [
  { x: 11.5, y: 11.5, pile: 'translate(-5px, -0.6px)' },
  { x: 1.5, y: 11.5, pile: 'translate(5px, -5px)' },
  { x: 11.5, y: 1.5, pile: 'translate(-5px, 0.6px)' },
  { x: 1.5, y: 1.5, pile: 'translate(5px, 0.6px)' },
];

/** Four squares that slide into a pile, as a stack of sheets seen from the side, and out again. */
export default function StackIcon({ stacked }: { stacked: boolean }) {
  return (
    <svg width={20} height={20} viewBox="0 0 20 20" className="overflow-visible" aria-hidden>
      {squares.map(({ x, y, pile }, i) => (
        <rect
          key={pile}
          x={x}
          y={y}
          width={7}
          height={7}
          rx={0.8}
          strokeWidth={1.7}
          vectorEffect="non-scaling-stroke"
          className={cn(
            // Filled, so that each sheet covers the one below it.
            'origin-center fill-page stroke-current [transform-box:fill-box]',
            'transition-transform duration-450 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none',
          )}
          style={{
            transform: stacked
              ? `${pile} scaleY(0.5) rotate(45deg) scale(1.7)`
              : 'translate(0px, 0px) scaleY(1) rotate(0deg) scale(1)',
            transitionDelay: `${i * 30}ms`,
          }}
        />
      ))}
    </svg>
  );
}
