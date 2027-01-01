import { RotateCcw } from 'lucide-react';
import { KindIcon, kindStyle, type ChartKind } from '../paint/mark';
import FilterMenu, { CheckOption } from '../ui/filter-menu';
import { cn, ui } from '../ui/styles';
import { scatterFilter as s } from './styles';

/** What the chart leaves out. */
export type Hidden = { sources: Set<string>; kinds: Set<ChartKind> };
export const nothingHidden: Hidden = { sources: new Set(), kinds: new Set() };

/** The set with this item added, or removed when it was in it. */
const flip = <T,>(set: Set<T>, item: T) => {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
};

type Props = {
  hidden: Hidden;
  onChange: (hidden: Hidden) => void;
  /** Each source and kind there is, with how many of its prices are in view. */
  sources: { name: string; color: string; count: number }[];
  kinds: { kind: ChartKind; count: number }[];
};

/** The sources and types of price to show in the chart. */
export default function ScatterFilter({ hidden, onChange, sources, kinds }: Props) {
  return (
    <FilterMenu
      active={Number(hidden.sources.size > 0) + Number(hidden.kinds.size > 0)}
      iconOnly
      className={s.menu}
      buttonClassName={s.trigger}
      panelClassName={s.panel}
    >
      <button
        type="button"
        className={cn(ui.textBtn, s.reset)}
        aria-label="Reset filters"
        disabled={!hidden.sources.size && !hidden.kinds.size}
        onClick={() => onChange(nothingHidden)}
      >
        <RotateCcw size={13} aria-hidden />
        Reset
      </button>
      <fieldset className={s.group}>
        <legend className={ui.filterLegend}>Source</legend>
        {sources.map(({ name, color, count }) => (
          <div key={name} className={s.source}>
            <CheckOption
              checked={!hidden.sources.has(name)}
              onChange={() => onChange({ ...hidden, sources: flip(hidden.sources, name) })}
            >
              <KindIcon kind="live" color={color} />
              <span className="min-w-0 truncate">{name}</span>
              <small className="text-muted">{count}</small>
            </CheckOption>
            {sources.length > 1 && (
              <button
                type="button"
                className={cn(ui.textBtn, 'shrink-0')}
                aria-label={`Show only ${name}`}
                onClick={() =>
                  onChange({ ...hidden, sources: new Set(sources.map((x) => x.name).filter((n) => n !== name)) })
                }
              >
                Only
              </button>
            )}
          </div>
        ))}
      </fieldset>
      <fieldset className={s.nextGroup}>
        <legend className={ui.filterLegend}>Type</legend>
        {kinds.map(({ kind, count }) => (
          <CheckOption
            key={kind}
            checked={!hidden.kinds.has(kind)}
            onChange={() => onChange({ ...hidden, kinds: flip(hidden.kinds, kind) })}
          >
            <KindIcon kind={kind} />
            {kindStyle[kind].label}
            <small className="text-muted">{count}</small>
          </CheckOption>
        ))}
      </fieldset>
    </FilterMenu>
  );
}
