import type { ReactNode } from 'react';
import type { PriceShown } from '../state/prefs';
import InfoTip from '../ui/info-tip';
import { cn, paper } from '../ui/styles';
import { Tabs } from '../ui/tabs';
import { priceLabel as s, refreshing } from './styles';

type Props = {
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
export default function PriceLabel({ title, about, price, shows, onShows, updating, children }: Props) {
  return (
    <section className={cn(paper, s.label, updating && refreshing)} aria-busy={updating}>
      <h3 className={s.title}>{title}</h3>
      <InfoTip label={`About the ${title.toLowerCase()}`} className={s.tip}>
        {about}
      </InfoTip>
      <div className={s.price}>{price}</div>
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
      <div className={s.foot}>{children}</div>
    </section>
  );
}
