'use client';
import { catalog, countries, defaultSources, watchPhotos } from '../../lib/market';
import SourceList from '../ui/source-list';
import { cn } from '../ui/styles';
import Questions from './questions';
import { infoPanes as s, menuPane } from './styles';

const contactEmail = 'khai.chan@outlook.com';

const questions = [
  {
    question: 'How is the market price worked out?',
    answer: (
      <p>
        Each watch page collects listings from classifieds, sale forums, eBay, shops and auction houses, about once a
        day. The market price is the median of listings that name this reference, in the selected currency and region.
        Catalog variants such as 126200-0001 also use listings that only say 126200 (labelled), unless they name a
        different dial; with 3 or more complete-variant prices only those are used. Cross-posts count once and far-off
        prices are excluded. Similar listings from the same model line are shown separately and never used for the
        price.
      </p>
    ),
  },
  {
    question: 'Why is asking different from sold?',
    answer: (
      <p>
        “Sold” or “Reported sale” means the sale price was published, for example by an auction house. “Sold · last
        asked” means the watch sold but only its asking price is known. Neither a removed listing nor a sold badge
        proves the final price.
      </p>
    ),
  },
  {
    question: 'What are the limits?',
    answer: (
      <p>
        The charts plot only observed prices; they do not reconstruct missing history. Chrono24 blocks automated access
        and Facebook groups are not connected, so prices there are not counted. Box, papers, condition and seller type
        affect price; no automatic valuation adjustment is applied. A small sample is not a reliable appraisal.
      </p>
    ),
  },
  {
    question: 'Where does the catalog come from?',
    answer: (
      <>
        <p>
          Browse the imported Timepiecepedia reference catalog (CC0 metadata). Coverage is incomplete and specifications
          have not been independently verified. Image rights are separate.
        </p>
        <p>
          <a href="https://github.com/timepiecepedia/timepiecepedia-data" target="_blank" rel="noreferrer">
            Timepiecepedia dataset and license ↗
          </a>
        </p>
      </>
    ),
  },
  {
    question: 'Where do the watch photos come from?',
    answer: (
      <p>
        {Object.entries(watchPhotos).map(([id, p]) => (
          <span key={id}>
            <a href={p.page} target="_blank" rel="noreferrer">
              {catalog.find((m) => m.id === id)?.brand} · {p.source} ↗
            </a>
            <br />
          </span>
        ))}
      </p>
    ),
  },
];

/** The menu's "How prices work". */
export function AboutPane() {
  return (
    <>
      <h3 className={menuPane.title}>How prices work</h3>
      <p className={s.text}>DuckWatch shows what a watch is worth. It has no selling or checkout features.</p>
      <Questions items={questions} />
    </>
  );
}

const sources = defaultSources.map((s) => ({
  ...s,
  detail: s.country ? `${s.mode} · ${countries[s.country]}` : s.mode,
}));

/** The menu's "Privacy". Keep it true to what the code stores and to which sites the browser asks for photos. */
export function PrivacyPane() {
  return (
    <>
      <h3 className={menuPane.title}>Privacy</h3>
      <p className={s.text}>
        DuckWatch has no accounts, no ads and no visitor tracking, and sets no cookies of its own.
      </p>
      <p className={s.text}>
        <strong>In your browser:</strong> favourites, region, currency, recent searches, recently viewed watches and
        their prices are saved on your device only. Clearing this site’s data in your browser removes them.
      </p>
      <p className={s.text}>
        <strong>Your IP address:</strong> when you open a watch whose prices have to be collected, your address is
        counted to stop overuse, and normally deleted within minutes. Cloudflare, which hosts the site, also processes
        it to deliver and protect the pages, and may keep request logs for a short time.
      </p>
      <p className={s.text}>
        <strong>Other sites:</strong> photos in listings load straight from the marketplaces, which see your IP address
        as if you had visited them.
      </p>
      <p className={s.text}>
        Questions? Write to{' '}
        <a className={s.link} href={`mailto:${contactEmail}`}>
          {contactEmail}
        </a>
        .
      </p>
    </>
  );
}

/** The menu's "Marketplace sources". */
export function SourcesPane() {
  return (
    <>
      <h3 className={menuPane.title}>Where prices come from</h3>
      <p className={cn(s.text, 'mb-4')}>
        Each watch page shows which sources answered. Asking prices, store prices and reported sales are kept apart;
        estimates and open bids are never counted as sales.
      </p>
      <p className={cn(s.text, 'mb-6')}>
        Is a marketplace missing? Contact me at{' '}
        <a
          className={s.link}
          href={`mailto:${contactEmail}?subject=${encodeURIComponent('Add a marketplace to DuckWatch')}`}
        >
          {contactEmail}
        </a>{' '}
        and I’ll look into adding it.
      </p>
      <SourceList sources={sources} />
    </>
  );
}
