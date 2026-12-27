'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, ChevronRight, Globe2, Search } from 'lucide-react';
import { currencies, type Model } from '../lib/market';
import { artFrames, framesLoaded } from './art-frames';
import { AboutPane, paneTitle, SourcesPane } from './info-panes';
import BalanceSpring from './balance-spring';
import MuseumLabel from './museum-label';
import Overlay, { CloseButton, closeOverlay } from './overlay';
import WatchCanvas from './watch-canvas';
import WatchPhoto, { photosLoaded } from './watch-photo';
import {
  ALL_WORLD,
  popularBrands,
  regionNames,
  regions,
  toggleRegion,
  type BrandFacet,
  type ModelLine,
  type Prefs,
  type Route,
} from './shared';
import { cardShadow, cn, ui } from './ui';

export type MenuPane = 'brands' | 'popular' | 'about' | 'sources' | 'market';

const row =
  'flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[15px] font-medium hover:text-accent-text';
const backButton = cn(ui.button, 'mb-2 -ml-3');
const option =
  'flex min-h-11 items-center justify-between gap-1.5 px-3 text-left text-[14px] text-ink-2 hover:bg-white aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-accent-text';

const currencySymbol = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    .formatToParts(0)
    .find((p) => p.type === 'currency')?.value;

/** Loads a catalog list and, with `pictures`, what it shows: null while loading, 'error' when it failed. */
function useCatalogList<T>(url: string, field: 'models' | 'items', pictures: (list: T[]) => Promise<unknown>) {
  const [state, setState] = useState<{ url: string; list: T[] | 'error' } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((r) =>
        r.ok ? (r.json() as Promise<Record<string, T[] | undefined>>) : Promise.reject(new Error(String(r.status))),
      )
      .then(async (d) => {
        const list = d[field] || [];
        await pictures(list);
        if (!controller.signal.aborted) setState({ url, list });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ url, list: 'error' });
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return state?.url === url ? state.list : null;
}

function PhotoTile({ model, label, onClick }: { model: Model; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={cn('group relative h-[170px] overflow-hidden bg-[#efeeeb] text-ink max-[760px]:h-[150px]', cardShadow)}
      onClick={onClick}
    >
      <WatchPhoto
        model={model}
        credit={false}
        fit
        className="absolute inset-x-0 top-3 mx-auto h-[calc(100%-60px)] w-[86%] p-0 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
        placeholderClassName="top-3 bottom-12"
      />
      <span className="absolute inset-x-1.5 bottom-1.5 bg-white/70 px-2 py-1.5 text-center text-[13px] leading-tight font-semibold backdrop-blur-sm group-hover:text-accent-text">
        {label}
      </span>
    </button>
  );
}

type PhotoTilesProps<T> = {
  list: T[] | 'error' | null;
  className?: string;
  children: (item: T, i: number) => ReactNode;
};

function PhotoTiles<T>({ list, className, children }: PhotoTilesProps<T>) {
  if (list === 'error') return <p className="text-[13px] text-danger">Could not load this list. Please try again.</p>;
  if (!list) return <BalanceSpring />;
  return <div className={cn('grid grid-cols-2 gap-2', className)}>{list.map(children)}</div>;
}

function BrandsPane({ brands, onBrand }: { brands: BrandFacet[]; onBrand: (brand: string) => void }) {
  const [filter, setFilter] = useState('');
  const q = filter.trim().toLowerCase();
  const popular = popularBrands.filter((b) => brands.some((x) => x.brand === b));
  const shown = brands.filter((b) => b.brand.toLowerCase().includes(q));
  const item = (brand: string) => (
    <li key={brand}>
      <button type="button" className={row} onClick={() => onBrand(brand)}>
        {brand}
        <ChevronRight size={15} className="shrink-0 text-muted" aria-hidden />
      </button>
    </li>
  );
  const list = 'm-0 grid list-none grid-cols-2 gap-x-2 p-0 max-[400px]:grid-cols-1';
  return (
    <>
      <label className="mb-6 flex items-center gap-2.5 rounded-full bg-white px-4 text-muted focus-within:outline-2 focus-within:outline-accent-strong">
        <Search size={15} aria-hidden />
        <input
          className="w-full border-0 bg-transparent px-0 py-2.5 text-[14px] text-ink outline-none focus-visible:outline-none max-[760px]:text-[16px]"
          placeholder="Find a brand"
          aria-label="Find a brand"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      {!q && popular.length > 0 && (
        <>
          <h3 className={paneTitle}>Popular brands</h3>
          <ul className={cn(list, 'mb-7')}>{popular.map(item)}</ul>
          <h3 className={paneTitle}>All {brands.length} brands</h3>
        </>
      )}
      <ul className={list}>{shown.map((b) => item(b.brand))}</ul>
      {q && !shown.length && <p className="text-[13px] text-ink-2">No brand matches “{filter.trim()}”.</p>}
    </>
  );
}

function ModelsPane({ brand, onBack, onOpen }: { brand: string; onBack: () => void; onOpen: (r: Route) => void }) {
  const lines = useCatalogList<ModelLine>(
    `/api/catalog?${new URLSearchParams({ facets: 'models', brand })}`,
    'models',
    (list) => photosLoaded(list.map((l) => l.model)),
  );
  return (
    <>
      <button type="button" className={backButton} onClick={onBack}>
        <ArrowLeft size={18} strokeWidth={2.2} aria-hidden /> All brands
      </button>
      <h3 className="mt-0 mb-4 flex items-baseline justify-between gap-3 text-[20px] font-semibold">
        {brand}
        <button type="button" className={ui.textBtn} onClick={() => onOpen({ view: 'home', brand })}>
          See all watches
        </button>
      </h3>
      <PhotoTiles list={lines}>
        {(l) => (
          <PhotoTile
            key={l.family}
            model={l.model}
            label={l.family}
            onClick={() => onOpen({ view: 'home', brand, family: l.family })}
          />
        )}
      </PhotoTiles>
    </>
  );
}

/** Framed like the most tracked watches on the front page. */
function PopularPane({ onOpen }: { onOpen: (r: Route) => void }) {
  const watches = useCatalogList<Model>('/api/catalog?popular=1&limit=16', 'items', (list) =>
    photosLoaded(list, framesLoaded(list.length)),
  );
  return (
    <>
      <h3 className={paneTitle}>Watches with the most prices</h3>
      <PhotoTiles list={watches} className="gap-x-9 gap-y-10 px-2 pt-3 max-[760px]:gap-x-6 max-[760px]:gap-y-8">
        {(m, i) => (
          <button
            key={m.id}
            type="button"
            className="group block min-w-0 self-start text-left text-ink focus-visible:outline-offset-[10px]"
            onClick={() => onOpen({ view: 'watch', id: m.id })}
          >
            <WatchCanvas
              model={m}
              frame={artFrames[i % artFrames.length]}
              className="aspect-[300/364] origin-bottom transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] motion-reduce:transition-none"
            />
            <MuseumLabel model={m} className="mt-6 w-[calc(100%-20px)] max-[760px]:mt-5 max-[760px]:w-full">
              <span className="block whitespace-normal">
                Ref. {m.reference}
                {m.nickname && ` · ${m.nickname}`}
              </span>
            </MuseumLabel>
          </button>
        )}
      </PhotoTiles>
    </>
  );
}

function MarketPane({ prefs, onPrefs }: { prefs: Prefs; onPrefs: (p: Prefs) => void }) {
  return (
    <>
      <h3 className={paneTitle} id="menu-region">
        Seller location
      </h3>
      <div className="mb-8 grid grid-cols-2 gap-1" role="group" aria-labelledby="menu-region">
        <button
          type="button"
          className={option}
          aria-pressed={!prefs.regions.length}
          onClick={() => onPrefs({ ...prefs, regions: [] })}
        >
          {ALL_WORLD}
          {!prefs.regions.length && <Check size={15} aria-hidden />}
        </button>
        {regions.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={option}
            aria-pressed={prefs.regions.includes(value)}
            onClick={() => onPrefs({ ...prefs, regions: toggleRegion(prefs.regions, value) })}
          >
            {label}
            {prefs.regions.includes(value) && <Check size={15} aria-hidden />}
          </button>
        ))}
      </div>
      <h3 className={paneTitle} id="menu-currency">
        Currency
      </h3>
      <div className="grid grid-cols-3 gap-1 max-[400px]:grid-cols-2" role="group" aria-labelledby="menu-currency">
        {currencies.map((c) => (
          <button
            key={c}
            type="button"
            className={option}
            aria-pressed={prefs.currency === c}
            onClick={() => onPrefs({ ...prefs, currency: c })}
          >
            <span>
              {c}
              {currencySymbol(c) !== c && <span className="ml-1.5 text-muted">{currencySymbol(c)}</span>}
            </span>
            {prefs.currency === c && <Check size={15} aria-hidden />}
          </button>
        ))}
      </div>
    </>
  );
}

type Props = {
  /** The section to open with; null starts at the top. */
  initialPane: MenuPane | null;
  route: Route;
  brands: BrandFacet[];
  favorites: number;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  onNavigate: (r: Route) => void;
  onClose: () => void;
};

/** The left menu: sections on the left, the chosen section beside them. On phones the section covers the list. */
export default function SiteMenu({
  initialPane,
  route,
  brands,
  favorites,
  prefs,
  onPrefs,
  onNavigate,
  onClose,
}: Props) {
  // null: nothing chosen yet. Phones then show the section list; wider screens show the brands next to it.
  const [chosen, setChosen] = useState(initialPane);
  const [brand, setBrand] = useState(route.brand || '');
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => closeOverlay(dialog);
  const go = (r: Route) => {
    close();
    onNavigate(r);
  };
  const pane = chosen || 'brands';
  const region = regionNames(prefs.regions);
  const show = (next: MenuPane) => {
    setChosen(next);
    setBrand('');
  };
  const section = (active = false) =>
    cn(
      'flex w-full items-center justify-between py-2.5 text-left text-[19px] font-semibold hover:text-accent-text',
      active && 'min-[761px]:text-accent-text',
    );
  const arrow = <ChevronRight size={18} className="text-muted min-[761px]:hidden" aria-hidden />;
  const paneButton = (id: MenuPane, label: string) => (
    <button type="button" className={section(pane === id)} aria-expanded={pane === id} onClick={() => show(id)}>
      {label} {arrow}
    </button>
  );

  return (
    <Overlay dialog={dialog} label="Menu" onClose={onClose}>
      {/* --edge is the header's own left margin, so Close lands exactly on Menu and the list lines up below it. */}
      <div className="contents [--edge:max(32px,50vw-608px)] max-[760px]:[--edge:16px]">
        <CloseButton
          label="Close menu"
          className="absolute top-[13px] left-[calc(var(--edge)-12px)] z-1 max-[760px]:top-2.5"
          onClick={close}
        />
        <div className="flex h-full w-[min(888px+var(--edge),100vw-90px)] motion-safe:animate-slide-right motion-safe:in-data-closing:animate-slide-left max-[760px]:w-full">
          <nav
            aria-label="Main"
            className={cn(
              'flex min-w-0 flex-1 flex-col overflow-y-auto border-t-[70px] border-transparent bg-white pt-[18px] pr-10 pb-8 pl-(--edge) max-[760px]:border-t-[64px] max-[760px]:pr-4',
              chosen && 'max-[760px]:hidden',
            )}
          >
            {paneButton('brands', 'Brands and models')}
            {paneButton('popular', 'Popular watches')}
            <button type="button" className={section()} onClick={() => go({ view: 'favorites' })}>
              <span>Favourites{favorites > 0 && <span className="ml-2 text-[15px] text-muted">{favorites}</span>}</span>
            </button>
            {paneButton('sources', 'Marketplace sources')}
            {paneButton('about', 'How prices work')}
            <button
              type="button"
              className={cn(
                'mt-8 flex w-full items-center gap-2 py-2 text-left text-[15px] hover:text-accent-text',
                pane === 'market' && 'min-[761px]:text-accent-text',
              )}
              aria-expanded={pane === 'market'}
              aria-label={`Location and currency: ${region}, ${prefs.currency}`}
              onClick={() => show('market')}
            >
              <Globe2 size={16} aria-hidden />
              <span className="flex-1">
                {region} · {prefs.currency}
              </span>
              {arrow}
            </button>
            <img className="mx-auto mt-auto pt-8" src="/logo.webp" width={52} height={84} alt="" />
          </nav>

          <div
            key={`${pane}-${brand}`}
            className={cn(
              'w-[min(534px,58%)] shrink-0 overflow-y-auto overscroll-contain bg-[#f7f6f3]/95 px-7 pt-[88px] pb-10 max-[760px]:w-full max-[760px]:border-t-[64px] max-[760px]:border-transparent max-[760px]:px-4 max-[760px]:pt-[18px]',
              !chosen && 'max-[760px]:hidden',
            )}
          >
            {!(pane === 'brands' && brand) && (
              <button
                type="button"
                className={cn(backButton, 'min-[761px]:hidden')}
                onClick={() => {
                  setChosen(null);
                  setBrand('');
                }}
              >
                <ArrowLeft size={18} strokeWidth={2.2} aria-hidden /> Menu
              </button>
            )}
            {pane === 'market' ? (
              <MarketPane prefs={prefs} onPrefs={onPrefs} />
            ) : pane === 'popular' ? (
              <PopularPane onOpen={go} />
            ) : pane === 'sources' ? (
              <SourcesPane />
            ) : pane === 'about' ? (
              <AboutPane />
            ) : brand ? (
              <ModelsPane brand={brand} onBack={() => show('brands')} onOpen={go} />
            ) : (
              <BrandsPane
                brands={brands}
                onBrand={(b) => {
                  setChosen('brands');
                  setBrand(b);
                }}
              />
            )}
          </div>
        </div>
      </div>
    </Overlay>
  );
}
