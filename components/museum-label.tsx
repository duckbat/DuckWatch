import type { ReactNode } from 'react';
import type { Model } from '../lib/market';
import { splitName } from '../lib/watch-name';
import InfoTip from './info-tip';
import type { PriceShown } from './shared';
import { Tabs } from './tabs';
import { cardShadow, cn, ui } from './ui';

/** The card of the labels. Its lines are darker than on the page, or they would not show on it. */
export const paper = cn(
  'paper block bg-[#f4f3ef] [--color-line-2:#e6e3dc] [--color-line:#dbd8d0] [--color-page:#f4f3ef]',
  cardShadow,
);

type Props = { model: Model; small?: boolean; className?: string; children: ReactNode };

/**
 * Set like the label next to a museum painting: maker, title and size, materials, and `children` in small print.
 * small: for a small canvas, without the materials.
 */
export default function MuseumLabel({ model, small, className, children }: Props) {
  const { title, detail } = splitName(model);
  const size = parseFloat(model.size);
  return (
    <span
      className={cn(
        paper,
        'leading-[1.35]',
        small ? 'px-2 pt-1.5 pb-2 text-[12px]' : 'px-2.5 pt-2 pb-2.5 text-[13.5px]',
        className,
      )}
    >
      <strong className="block truncate font-bold">{model.brand}</strong>
      <span className="line-clamp-2">
        <strong className="font-bold italic">{title}</strong>
        {/* Many names already end with the size: "Datejust 41". */}
        {size > 0 && !title.includes(String(size)) && `, ${size}\u00a0mm`}
      </span>
      {!small && detail && <span className="block truncate text-[12px]">{detail.replaceAll(' · ', ', ')}</span>}
      <span className={cn('block truncate text-[11px] text-ink-2', small ? 'mt-1' : 'mt-1.5')}>{children}</span>
    </span>
  );
}

type PriceLabelProps = {
  title: string;
  /** What the price is, in a tooltip. */
  about: string;
  price: ReactNode;
  /** Which price it is; without one there is nothing to choose between. */
  shows: PriceShown | null | undefined;
  onShows: (shows: PriceShown) => void;
  updating: boolean;
  /** Small print. */
  children?: ReactNode;
};

/** A price on a label like that of a painting. As tall while it loads as with a price. */
export function PriceLabel({ title, about, price, shows, onShows, updating, children }: PriceLabelProps) {
  return (
    <section
      className={cn(paper, 'relative min-h-[202px] px-5 pt-4 pb-[18px]', updating && ui.refreshing)}
      aria-busy={updating}
    >
      <h3 className="m-0 mr-7 text-[15px] font-bold">{title}</h3>
      <InfoTip label={`About the ${title.toLowerCase()}`} className="absolute top-2 right-2">
        {about}
      </InfoTip>
      <div className="mt-1 mb-1.5 flex h-11 items-center">{price}</div>
      {shows && (
        <Tabs
          label={`${title}: which one`}
          size="sm"
          items={[
            ['median', 'Median'],
            ['lowest', 'Lowest'],
          ]}
          value={shows}
          onChange={onShows}
        />
      )}
      <div className="mt-2 flex flex-col items-start gap-0.5 text-xs text-ink-2">{children}</div>
    </section>
  );
}
