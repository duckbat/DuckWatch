'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { catalog, type Fx, type Model } from '../lib/market';
import BrandsView from '../components/brands/brands-view';
import { FavoritesContext, useSavedFavorites } from '../components/favorites/favorites';
import FavoritesView from '../components/favorites/favorites-view';
import SiteFooter from '../components/footer/site-footer';
import SiteHeader, { type MenuState } from '../components/header/site-header';
import { CoverPainting } from '../components/home/home-cover';
import HomeView from '../components/home/home-view';
import SearchResults from '../components/home/search-results';
import BalanceSpring from '../components/loader/balance-spring';
import MovementView from '../components/movement/movement-view';
import { findExhibit, MOVEMENT } from '../components/museum/exhibits';
import MuseumView from '../components/museum/museum-view';
import { defaultPrefs, readPrefs, type Prefs } from '../components/state/prefs';
import { pageTitle } from '../components/state/page-title';
import { fetchModels } from '../components/state/price-cache';
import { parseRoute, routeUrl, type Route } from '../components/state/route';
import { readSavedList, save } from '../components/state/storage';
import type { BrandFacet, LoadState } from '../components/state/types';
import ErrorView from '../components/ui/error-view';
import { cn } from '../components/ui/styles';
import WatchDetail from '../components/watch-page/watch-detail';
import MobileChrome from '../components/mobile/chrome';

const PREFS_KEY = 'duckwatch:prefs';
const RECENT_KEY = 'duckwatch:recent-watches';

/** How many pages back the page is that led to this watch or this exhibit; 0 when none did. */
const stepsToList = () => Number((history.state as { stepsToList?: number } | null)?.stepsToList) || 0;
/** The variants of a watch each have an address, but share one page, so choosing another keeps the page as it is. */
const pageId = () => (history.state as { page?: string } | null)?.page || 'first';

export default function Home() {
  const [route, setRoute] = useState<Route>({ view: 'home' });
  const [page, setPage] = useState('first');
  const [ready, setReady] = useState(false);
  const [brands, setBrands] = useState<BrandFacet[]>([]);
  const [brandsState, setBrandsState] = useState<LoadState>('loading');
  const [detailsState, setDetailsState] = useState<LoadState>('loading');
  const [tries, setTries] = useState(0);
  const [models, setModels] = useState<Record<string, Model>>(() => Object.fromEntries(catalog.map((m) => [m.id, m])));
  const [prefs, setPrefsState] = useState<Prefs>(defaultPrefs);
  const [menu, setMenu] = useState<MenuState>(null);
  const [searching, setSearching] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  /** Exchange rates: undefined while they load, null when there are none. */
  const [fx, setFx] = useState<Fx | null>();
  const favorites = useSavedFavorites();

  // ---- Routing (by address, so links and the back button work) ----
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server knows neither, so the first render must not
    setRoute(parseRoute(location));
    setPage(pageId());
    setReady(true);
    setPrefsState(readPrefs(PREFS_KEY));
    setRecentIds(readSavedList(RECENT_KEY));
    const onPop = () => {
      setRoute(parseRoute(location));
      setPage(pageId());
      setMenu(null);
      setSearching(false);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((r: Route, stay = false) => {
    const url = routeUrl(r);
    if (url !== location.pathname + location.search) {
      const fromWatch = parseRoute(location).view === 'watch';
      const steps =
        r.view === 'movement' || (r.view === 'museum' && r.id)
          ? 1
          : r.view !== 'watch'
            ? 0
            : !fromWatch
              ? 1
              : stepsToList() && stepsToList() + 1;
      history.pushState({ stepsToList: steps, page: stay ? pageId() : `${url} ${Date.now()}` }, '', url);
    }
    setPage(pageId());
    setRoute(r);
    if (!stay) scrollTo({ top: 0 });
  }, []);
  /** From a watch or an exhibit to the page it was opened from, past any other watches opened in between. */
  const backToList = (list: Route) => {
    const steps = stepsToList();
    if (steps) history.go(-steps);
    // Opened by a link: there is no list to go back to.
    else navigate(list);
  };
  const setPrefs = (p: Prefs) => {
    setPrefsState(p);
    // Price limits are amounts in the old currency.
    if (p.currency !== prefs.currency && (route.min || route.max))
      navigate({ ...route, min: undefined, max: undefined }, true);
    save(PREFS_KEY, p);
  };

  useEffect(() => {
    fetch('/api/fx', { signal: AbortSignal.timeout(8000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setFx(d as Fx | null))
      .catch(() => setFx(null));
  }, []);
  const noBrands = !brands.length;
  useEffect(() => {
    if (!noBrands) return;
    fetch('/api/catalog?facets=brands')
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        setBrands(((await r.json()) as { brands?: BrandFacet[] }).brands || []);
        setBrandsState('ready');
      })
      .catch(() => setBrandsState('failed'));
  }, [noBrands, tries]);

  const addModels = useCallback(
    (ms: Model[]) => setModels((prev) => ({ ...prev, ...Object.fromEntries(ms.map((m) => [m.id, m])) })),
    [],
  );

  // Catalog details of the recently viewed and favourite watches.
  useEffect(() => {
    const ids = [...new Set([...recentIds, ...favorites.ids])].filter((id) => !models[id]);
    if (!ids.length) return;
    const controller = new AbortController();
    fetchModels(ids, { signal: controller.signal })
      .then((ms) => {
        addModels(ms);
        setDetailsState('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetailsState('failed');
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentIds, favorites.ids, tries]);
  const retry = () => {
    if (brandsState === 'failed') setBrandsState('loading');
    if (detailsState === 'failed') setDetailsState('loading');
    setTries((n) => n + 1);
  };

  useEffect(() => {
    if (route.view !== 'watch' || !route.id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a watch opens by link, click or Back: all end up here
    setRecentIds((prev) => {
      const next = [route.id!, ...prev.filter((x) => x !== route.id)].slice(0, 12);
      save(RECENT_KEY, next);
      return next;
    });
  }, [route]);

  // The server names the first page; the pages after it open without the server.
  const opened = route.view === 'watch' ? models[route.id!] : undefined;
  useEffect(() => {
    if (ready && (route.view !== 'watch' || opened)) document.title = pageTitle(route, opened);
  }, [ready, route, opened]);

  const exhibit = route.view === 'movement' ? MOVEMENT : route.view === 'museum' ? findExhibit(route.id) : undefined;
  const alone = ready && !!exhibit;
  // The link or button pressed is gone with its page, so the keyboard goes on at the exhibit, and back at its card.
  const lastExhibit = useRef<string | null>(null);
  const inMuseum = route.view === 'museum' && !route.id;
  useEffect(() => {
    if (!ready) return;
    const before = lastExhibit.current;
    lastExhibit.current = exhibit?.id ?? '';
    if (before === null) return;
    const next = exhibit
      ? document.querySelector<HTMLElement>('main h1')
      : inMuseum && document.getElementById(`open-${before}`);
    if (next) next.focus({ preventScroll: true });
  }, [ready, exhibit, inMuseum]);
  const cover = ready && route.view === 'home' && !route.q && !route.brand;

  return (
    <FavoritesContext.Provider value={favorites}>
      <div className="relative isolate flex min-h-screen flex-col bg-page text-[14px] text-ink transition-[background-color] duration-700 motion-reduce:transition-none">
        {cover && <CoverPainting />}
        <SiteHeader
          overCover={cover}
          menu={menu}
          onMenu={setMenu}
          searching={searching}
          onSearching={setSearching}
          route={route}
          brands={brands}
          favorites={favorites.ids.length}
          prefs={prefs}
          onPrefs={setPrefs}
          onNavigate={navigate}
        />
        <main
          data-phone-main={alone ? undefined : ''}
          className={cn(
            'w-full flex-1',
            !alone && 'mx-auto max-w-[1280px] px-8 pt-7 pb-16 max-[760px]:px-4 max-[760px]:pt-[18px] max-[760px]:pb-12',
          )}
        >
          {!ready ? (
            <BalanceSpring />
          ) : route.view === 'watch' && route.id ? (
            <WatchDetail
              key={page}
              modelId={route.id}
              model={models[route.id]}
              prefs={prefs}
              onPrefs={setPrefs}
              onNavigate={navigate}
              onBack={() => backToList({ view: 'home', brand: models[route.id!]?.brand })}
              onModels={addModels}
              fx={fx}
            />
          ) : route.view === 'favorites' ? (
            <FavoritesView
              models={models}
              state={detailsState}
              onRetry={retry}
              prefs={prefs}
              onPrefs={setPrefs}
              onNavigate={navigate}
            />
          ) : route.view === 'brands' ? (
            <BrandsView brands={brands} state={brandsState} onRetry={retry} onNavigate={navigate} />
          ) : exhibit ? (
            <MovementView
              key={exhibit.id}
              exhibit={exhibit}
              from={route.from}
              onBack={() => backToList({ view: 'museum' })}
              onHome={() => navigate({ view: 'home' })}
              onNavigate={navigate}
            />
          ) : route.view === 'museum' && !route.id ? (
            <MuseumView onNavigate={navigate} />
          ) : route.view === 'missing' || route.view === 'museum' ? (
            <ErrorView title="Page not found" onHome={() => navigate({ view: 'home' })}>
              There is nothing at this address. It may be mistyped, or the page may have moved.
            </ErrorView>
          ) : route.q || route.brand ? (
            <SearchResults route={route} prefs={prefs} onNavigate={navigate} onModels={addModels} />
          ) : (
            <HomeView
              prefs={prefs}
              onNavigate={navigate}
              onSearch={() => setSearching(true)}
              onBrands={() => setMenu({ pane: 'brands' })}
              recent={recentIds.map((id) => models[id]).filter(Boolean)}
              onModels={addModels}
            />
          )}
        </main>
        <SiteFooter prefs={prefs} onNavigate={navigate} onMenu={(pane) => setMenu({ pane })} />
        {ready && (
          <MobileChrome
            route={route}
            exhibit={alone}
            searching={searching}
            menuOpen={!!menu}
            favorites={favorites.ids.length}
            onNavigate={navigate}
            onSearch={() => setSearching(true)}
            onMenu={() => setMenu({ pane: null })}
          />
        )}
      </div>
    </FavoritesContext.Provider>
  );
}
