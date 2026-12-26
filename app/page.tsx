'use client';
import { useCallback, useEffect, useState } from 'react';
import { catalog, type Fx, type Model } from '../lib/market';
import SiteHeader, { type MenuState } from '../components/site-header';
import SiteFooter from '../components/site-footer';
import { CoverPainting } from '../components/home-cover';
import HomeView from '../components/home-view';
import WatchDetail from '../components/watch-detail';
import { FavoritesContext, useSavedFavorites } from '../components/favorites';
import FavoritesView from '../components/favorites-view';
import { fetchModels } from '../components/price-cache';
import BalanceSpring from '../components/balance-spring';
import BrandsView from '../components/brands-view';
import {
  defaultPrefs,
  parseRoute,
  readPrefs,
  readSavedList,
  routeUrl,
  type BrandFacet,
  type LoadState,
  type Prefs,
  type Route,
} from '../components/shared';

const PREFS_KEY = 'duckwatch:prefs';
const RECENT_KEY = 'duckwatch:recent-watches';

/** How many pages back the list is that led to this watch; 0 when none did. */
const stepsToList = () => Number((history.state as { stepsToList?: number } | null)?.stepsToList) || 0;

export default function Home() {
  const [route, setRoute] = useState<Route>({ view: 'home' });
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
  const [fx, setFx] = useState<Fx | null>(null);
  const favorites = useSavedFavorites();

  // ---- Routing (query-string based so links and the back button work) ----
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server knows neither, so the first render must not
    setRoute(parseRoute(location.search));
    setReady(true);
    setPrefsState(readPrefs(PREFS_KEY));
    setRecentIds(readSavedList(RECENT_KEY));
    const onPop = () => {
      setRoute(parseRoute(location.search));
      setMenu(null);
      setSearching(false);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((r: Route) => {
    const url = routeUrl(r);
    if (url !== location.pathname + location.search) {
      const fromWatch = parseRoute(location.search).view === 'watch';
      const steps = r.view !== 'watch' ? 0 : !fromWatch ? 1 : stepsToList() && stepsToList() + 1;
      history.pushState({ stepsToList: steps }, '', url);
    }
    setRoute(r);
    scrollTo({ top: 0 });
  }, []);
  /** From a watch to the list it was opened from, past any other watches opened in between. */
  const backToList = (brand?: string) => {
    const steps = stepsToList();
    if (steps) history.go(-steps);
    // Opened by a link: there is no list to go back to.
    else navigate({ view: 'home', brand });
  };
  const setPrefs = (p: Prefs) => {
    setPrefsState(p);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch {}
  };

  useEffect(() => {
    fetch('/api/fx')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setFx(d as Fx | null))
      .catch(() => {});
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
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, [route]);

  const cover = ready && route.view === 'home' && !route.q && !route.brand;

  return (
    <FavoritesContext.Provider value={favorites}>
      <div className="relative isolate flex min-h-screen flex-col bg-page text-[14px] text-ink">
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
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-8 pt-7 pb-16 max-[760px]:px-4 max-[760px]:pt-[18px] max-[760px]:pb-12">
          {!ready ? (
            <BalanceSpring />
          ) : route.view === 'watch' && route.id ? (
            <WatchDetail
              key={route.id}
              modelId={route.id}
              model={models[route.id]}
              prefs={prefs}
              onPrefs={setPrefs}
              onNavigate={navigate}
              onBack={() => backToList(models[route.id!]?.brand)}
              onModels={addModels}
              fx={fx}
            />
          ) : route.view === 'favorites' ? (
            <FavoritesView models={models} state={detailsState} onRetry={retry} prefs={prefs} onNavigate={navigate} />
          ) : route.view === 'brands' ? (
            <BrandsView brands={brands} state={brandsState} onRetry={retry} onNavigate={navigate} />
          ) : (
            <HomeView
              route={route}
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
      </div>
    </FavoritesContext.Provider>
  );
}
