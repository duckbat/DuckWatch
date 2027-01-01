'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Fx, Model } from '../../lib/market';
import { FavoriteButton } from '../favorites/favorites';
import BalanceSpring, { fetchLoaders } from '../loader/balance-spring';
import { PAINT_MS } from '../paint/dial-dab';
import { priceScope, regionNames, type Prefs } from '../state/prefs';
import { fetchModels, RememberPrice } from '../state/price-cache';
import type { Route } from '../state/route';
import type { LoadState } from '../state/types';
import ErrorView from '../ui/error-view';
import { cn, ui } from '../ui/styles';
import { ScrollRow } from '../watch-card/scroll-row';
import { Canvas } from '../watch-card/watch-canvas';
import { WatchCard } from '../watch-card/watch-card';
import WatchPhoto, { photosLoaded } from '../watch-card/watch-photo';
import HistoryCard from './history-card';
import { everyListing } from './listing-table';
import ListingsCard from './listings-card';
import ModelSpecs from './model-specs';
import { copyOf, peelOff } from './peel';
import { MarketLabel, periodWord, StoreLabel } from './price-labels';
import PriceScatter from './price-scatter';
import PricesStatus from './prices-status';
import StoreOffers, { type OffersView } from './store-offers';
import { loaderAtOnce, watchPage as s } from './styles';
import { useRelated, useVariants } from './use-catalog';
import { useLivePrices, useOtherSimilar } from './use-live-prices';
import VariantPicker, { type VariantPrices } from './variant-picker';
import { readPrices } from './watch-prices';

/** What the page showed when another variant was chosen: nothing jumps while that one loads. */
type Before = {
  to: string;
  photo: boolean;
  heights: { labels?: number; graph?: number; listings?: number };
  prices: Record<string, VariantPrices> | null;
};
/** The second label comes off a little later. */
const NEXT_LABEL_MS = 160;

type Props = {
  modelId: string;
  model: Model | undefined;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  /** stay: keep the place on the page instead of going to the top. */
  onNavigate: (r: Route, stay?: boolean) => void;
  onBack: () => void;
  onModels: (ms: Model[]) => void;
  /** Exchange rates: undefined while they load, null when there are none. */
  fx: Fx | null | undefined;
};

/** A watch's own page: its photo and variants, what it costs, how that changed, and every listing behind it. */
export default function WatchDetail({ modelId, model, prefs, onPrefs, onNavigate, onBack, onModels, fx }: Props) {
  const scope = priceScope(prefs);
  const found = useLivePrices(modelId);
  const { variants, variantsState } = useVariants(modelId, scope);
  const related = useRelated(model, scope, onModels);

  const [lookup, setLookup] = useState<LoadState | 'missing'>('loading');
  const [listingChoice, setListingChoice] = useState(everyListing);
  const [showSimilar, setShowSimilar] = useState(false);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const [offersView, setOffersView] = useState<OffersView>({ region: 'Global', showGone: false });
  /** The list of variants. null: not opened yet. */
  const [listOpen, setListOpen] = useState<boolean | null>(null);

  const [limitsIn, setLimitsIn] = useState(prefs.currency);
  if (limitsIn !== prefs.currency) {
    // Price limits are amounts in the old currency.
    setLimitsIn(prefs.currency);
    setListingChoice({ places: listingChoice.places });
  }
  const [shownId, setShownId] = useState(modelId);
  if (shownId !== modelId) {
    // Another variant on the same page: only what is the same for all of them stays.
    setShownId(modelId);
    setLookup('loading');
    setListingChoice(everyListing);
  }

  const known = Boolean(model);
  useEffect(() => {
    if (known || lookup !== 'loading') return;
    fetchModels([modelId])
      .then((items) => (items.length ? onModels(items) : setLookup('missing')))
      .catch(() => setLookup('failed'));
  }, [modelId, known, lookup, onModels]);

  // ---- Changing to another variant ----
  const [chosenBefore, setBefore] = useState<Before | null>(null);
  const before = chosenBefore?.to === modelId ? chosenBefore : null;
  /** On a wide screen, the photo stays in the loader while the chosen variant is painted. */
  const [painting, setPainting] = useState<Before | null>(null);
  useEffect(() => {
    if (!painting) return;
    const done = setTimeout(() => setPainting(null), PAINT_MS);
    return () => clearTimeout(done);
  }, [painting]);
  const labels = useRef<HTMLDivElement>(null);
  const graph = useRef<HTMLElement>(null);
  const listingsPart = useRef<HTMLElement>(null);
  const peeling = useRef<(() => void)[]>([]);

  // Without the variants and the exchange rates, the price would be a median of only some of the listings.
  const settled = fx !== undefined && variantsState !== 'loading';
  const live = settled ? found.received : null;
  const state = settled || found.state === 'error' ? found.state : 'loading';
  const { others, loadingOthers } = useOtherSimilar(modelId, showSimilar && (live?.otherSimilar ?? 0) > 0);

  if ((lookup === 'failed' || lookup === 'missing') && !model) {
    const missing = lookup === 'missing';
    return (
      <ErrorView
        title={missing ? 'Watch not found' : 'Could not load this watch'}
        onHome={() => onNavigate({ view: 'home' })}
      >
        {missing ? 'This reference is not in the catalog.' : 'Check your connection and reload the page.'}
      </ErrorView>
    );
  }
  if (!model) return <BalanceSpring label="Loading watch…" />;

  const prices = readPrices({ model, variants, live, others, prefs, fx });
  const { hasVariants, allDials, marketPrice } = prices;
  const points = prices.chartPoints(showSimilar);
  const listPrices = listOpen === null || (!live && state === 'loading') ? null : prices.perVariant();
  const heights = state === 'loading' ? before?.heights : undefined;
  const family = (model as Model & { family?: string }).family;

  /** Prices all variants together, or only this one. */
  const showVariant = (dialScope: Prefs['dialScope'], v: Model = model) => {
    if (v.id === model.id && dialScope === prefs.dialScope) return;
    const phone = matchMedia('(max-width: 760px)').matches;
    peeling.current.forEach((stop) => stop());
    peeling.current = [];
    if (!phone) {
      const old = Array.from(labels.current!.children, (label) => copyOf(label as HTMLElement));
      peeling.current = old.map((label, i) =>
        peelOff(label, labels.current!.children[i] as HTMLElement, i * NEXT_LABEL_MS),
      );
    }
    const shown: Before = {
      to: v.id,
      photo: v.id !== model.id,
      // While still loading, the parts already have the heights from before.
      heights: live
        ? {
            labels: labels.current!.offsetHeight,
            graph: graph.current?.offsetHeight,
            listings: listingsPart.current?.offsetHeight,
          }
        : (before?.heights ?? {}),
      prices: live ? listPrices : (before?.prices ?? null),
    };
    setBefore(shown);
    if (!phone && !matchMedia('(prefers-reduced-motion: reduce)').matches) setPainting(shown);
    if (dialScope !== prefs.dialScope) onPrefs({ ...prefs, dialScope });
    if (v.id === model.id) return;
    photosLoaded([v]);
    onModels([v]);
    onNavigate({ view: 'watch', id: v.id }, true);
  };

  const photoLoader = <BalanceSpring label="Loading photo…" className={cn(s.loader, before && loaderAtOnce)} />;
  return (
    <div>
      <button type="button" data-glass-control="" className={cn(ui.button, s.back)} onClick={onBack}>
        <ArrowLeft size={18} strokeWidth={2.2} aria-hidden /> Back
      </button>
      <header className={s.header}>
        <div className="min-w-0">
          <p className={s.name}>
            {model.brand} {family || model.name}
            {model.nickname && !allDials && ` “${model.nickname}”`}
          </p>
          <h1 className={s.reference}>Ref. {model.reference}</h1>
        </div>
        <FavoriteButton modelId={model.id} className={s.favorite} />
      </header>

      <section className={s.top}>
        <div className="min-w-0">
          <Canvas className={s.canvas}>
            {painting?.photo && !matchMedia('(max-width: 760px)').matches ? (
              photoLoader
            ) : (
              <WatchPhoto
                key={model.imageUrl || model.id}
                model={model}
                fit
                cutout
                loader={photoLoader}
                className={s.photo}
                cutClassName={s.photoShadow}
              />
            )}
          </Canvas>
          {hasVariants ? (
            <div className={s.underPhoto}>
              <VariantPicker
                variants={variants}
                current={model}
                all={allDials}
                priceNote={[periodWord(prefs.period), prefs.regions.length && regionNames(prefs.regions)]
                  .filter(Boolean)
                  .join(', ')}
                currency={prefs.currency}
                prices={live ? listPrices : (before?.prices ?? listPrices)}
                open={listOpen}
                onOpen={(open) => {
                  setListOpen(open);
                  if (open) fetchLoaders();
                }}
                onChoose={showVariant}
              />
            </div>
          ) : (
            family && (
              <p className={s.fullName}>
                {model.name}
                {model.size ? ` · ${model.size}` : ''}
              </p>
            )
          )}
          <div className="mt-3 text-center">
            <button className={ui.textBtn} onClick={() => setSpecsOpen(true)}>
              Model specifications <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <div
            ref={labels}
            className={s.labels}
            // No jump while the prices of another variant load.
            style={{ minHeight: heights?.labels }}
          >
            <MarketLabel prices={prices} state={state} prefs={prefs} onPrefs={onPrefs} />
            <StoreLabel
              prices={prices}
              state={state}
              prefs={prefs}
              onPrefs={onPrefs}
              onOffers={() => setOffersOpen(true)}
            />
          </div>
          <HistoryCard
            prices={prices}
            state={state}
            empty={!live}
            atOnce={Boolean(before)}
            prefs={prefs}
            onPrefs={onPrefs}
            onRetry={found.retry}
          />
          <PricesStatus
            live={live}
            state={state}
            error={found.error}
            prices={prices}
            fx={fx}
            onCurrency={(currency) => onPrefs({ ...prefs, currency })}
          />
        </div>
      </section>

      {(points.length > 0 || heights?.graph) && (
        <section ref={graph} className={s.graph} style={{ minHeight: heights?.graph }} aria-label="Listings graph">
          {points.length > 0 ? (
            <PriceScatter
              key={`${model.id} ${prefs.currency} ${prefs.dialScope}`}
              title="Listings graph"
              titleId="graph-title"
              points={points}
              currency={prefs.currency}
              period={prefs.period}
              marketPrice={marketPrice}
            />
          ) : (
            <BalanceSpring label="Loading listings graph…" className={cn(s.loader, loaderAtOnce)} />
          )}
        </section>
      )}

      <ListingsCard
        ref={listingsPart}
        minHeight={heights?.listings}
        prices={prices}
        live={live}
        state={state}
        atOnce={Boolean(before)}
        prefs={prefs}
        choice={listingChoice}
        onChoice={setListingChoice}
        showSimilar={showSimilar}
        onShowSimilar={setShowSimilar}
        otherSimilar={{ count: others ? 0 : (live?.otherSimilar ?? 0), loading: loadingOthers }}
        onRetry={found.retry}
      />

      {related.length > 0 && (
        <section className="mt-11">
          <div className={ui.sectionHead}>
            <h2>Related watches</h2>
            <button
              className={cn(ui.textBtn, 'ml-auto')}
              onClick={() => onNavigate({ view: 'home', brand: model.brand })}
            >
              More {model.brand} <ChevronRight size={14} />
            </button>
          </div>
          <ScrollRow label="Related watches" large>
            {related.map((m) => (
              <WatchCard key={m.id} model={m} small onOpen={() => onNavigate({ view: 'watch', id: m.id })} />
            ))}
          </ScrollRow>
        </section>
      )}

      {/* Cards show 1 year and all dials, in the chosen regions; save this page's price only when it matches. */}
      {state === 'ready' &&
        variantsState === 'ready' &&
        fx &&
        marketPrice !== null &&
        prefs.period === '365' &&
        (!hasVariants || allDials) && (
          <RememberPrice
            id={model.id}
            scope={scope}
            market={{ price: Math.round(marketPrice), currency: prefs.currency, count: prices.count }}
          />
        )}
      {offersOpen && (
        <StoreOffers
          reference={model.reference}
          currency={prefs.currency}
          prices={prices}
          view={offersView}
          onView={setOffersView}
          onClose={() => setOffersOpen(false)}
        />
      )}
      {specsOpen && (
        <ModelSpecs
          model={model}
          onClose={() => setSpecsOpen(false)}
          onOpen={(id) => {
            setSpecsOpen(false);
            onNavigate({ view: 'watch', id });
          }}
        />
      )}
    </div>
  );
}
