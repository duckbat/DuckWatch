'use client';
import Questions from './questions';
import SourceList from './source-list';
import { catalog, countries, defaultSources, watchPhotos } from '../lib/market';

const contactEmail = 'khai.chan@outlook.com';

export const paneTitle = 'mt-0 mb-3 text-[13px] font-semibold tracking-normal text-accent-text';

const questions = [
  {
    question: 'How is the market price worked out?',
    answer: (
      <p>
        Each watch page checks Tori.fi, FINN.no, Blocket and DBA live, sale forums through WatchRecon, the WatchUSeek
        feed, and eBay when API credentials are configured. The market price is the median of listings that name this
        reference, in the selected currency and region. Catalog variants such as 126200-0001 also use listings that only
        say 126200 (labelled), unless they name a different dial; with 3 or more complete-variant prices only those are
        used. Cross-posts count once and far-off prices are excluded. Similar listings from the same model line are
        shown separately and never used for the price.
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
      <h3 className={paneTitle}>How prices work</h3>
      <p className="mt-0 mb-3 text-[14px] leading-[1.65] text-ink-2">
        DuckWatch shows what a watch is worth. It has no selling or checkout features.
      </p>
      <Questions items={questions} />
    </>
  );
}

const sources = defaultSources.map((s) => ({
  ...s,
  detail: s.country ? `${s.mode} · ${countries[s.country]}` : s.mode,
}));

/** The menu's "Marketplace sources". */
export function SourcesPane() {
  return (
    <>
      <h3 className={paneTitle}>Where prices come from</h3>
      <p className="mt-0 mb-4 text-[14px] leading-[1.65] text-ink-2">
        Each watch page shows which sources answered. Asking prices, store prices and reported sales are kept apart;
        estimates and open bids are never counted as sales.
      </p>
      <p className="mt-0 mb-6 text-[14px] leading-[1.65] text-ink-2">
        Is a marketplace missing? Contact me at{' '}
        <a
          className="font-medium text-ink underline hover:text-accent-text"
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
