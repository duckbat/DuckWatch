'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { Heart, Landmark, Search } from 'lucide-react';
import SiteMenu, { type MenuPane } from '../menu/site-menu';
import SearchPanel from '../search/search-panel';
import { priceScope, type Prefs } from '../state/prefs';
import { forBrowser, routeUrl, type Route } from '../state/route';
import type { BrandFacet } from '../state/types';
import { cn, ui } from '../ui/styles';
import { siteHeader as s } from './styles';

export type MenuState = { pane: MenuPane | null } | null;

type Props = {
  /** The page starts with the painting, which shows through the bar until the page is scrolled. */
  overCover: boolean;
  menu: MenuState;
  onMenu: (menu: MenuState) => void;
  searching: boolean;
  onSearching: (open: boolean) => void;
  route: Route;
  brands: BrandFacet[];
  favorites: number;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  onNavigate: (r: Route) => void;
};

/** Pixels to scroll until the bar over the painting is full glass. */
const GLASS_DISTANCE = 180;

export default function SiteHeader({
  overCover,
  menu,
  onMenu,
  searching,
  onSearching,
  route,
  brands,
  favorites,
  prefs,
  onPrefs,
  onNavigate,
}: Props) {
  const bar = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // Over the painting, the glass fades in with the scroll position instead of all at once.
  // Set before the first paint: the bar must not flash white over the painting.
  useLayoutEffect(() => {
    let frame = 0;
    const apply = () => {
      frame = 0;
      const y = scrollY;
      bar.current!.style.setProperty('--glass', overCover ? String(Math.min(1, y / GLASS_DISTANCE)) : '1');
      const next = y > GLASS_DISTANCE / 2;
      setScrolled((was) => (was === next ? was : next));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [overCover]);
  const clear = overCover && !scrolled;
  return (
    <>
      <header ref={bar} data-desktop-header="" className={cn(s.header, clear && 'text-white')}>
        <div aria-hidden className={s.glass} />
        <div className={ui.topBar}>
          <button
            type="button"
            className={s.menuButton}
            aria-label="Menu"
            aria-haspopup="dialog"
            onClick={() => onMenu({ pane: null })}
          >
            <span className={s.menuLines} aria-hidden>
              <span className="h-[2px] bg-current" />
              <span className="h-[2px] bg-current" />
            </span>
            <span className="max-[760px]:hidden">Menu</span>
          </button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the page has its own routing; Link would add a second */}
          <a
            aria-label="DuckWatch home"
            href="/"
            onClick={(e) => {
              if (forBrowser(e)) return;
              e.preventDefault();
              onNavigate({ view: 'home' });
            }}
          >
            <img src="/logo.webp" width={46} height={46} alt="" />
          </a>
          <div className={s.actions}>
            <button
              type="button"
              className={s.iconButton}
              aria-label="Search"
              aria-haspopup="dialog"
              onClick={() => onSearching(true)}
            >
              <Search size={20} strokeWidth={2.4} aria-hidden />
            </button>
            <a
              href={routeUrl({ view: 'museum' })}
              aria-label="Museum"
              title="Museum"
              aria-current={route.view === 'museum' && !route.id ? 'page' : undefined}
              className={s.iconButton}
              onClick={(e) => {
                if (forBrowser(e)) return;
                e.preventDefault();
                onNavigate({ view: 'museum' });
              }}
            >
              <Landmark size={20} strokeWidth={2.2} aria-hidden />
            </a>
            <button
              type="button"
              className={s.iconButton}
              aria-label={`Favourites (${favorites})`}
              aria-current={route.view === 'favorites' ? 'page' : undefined}
              onClick={() => onNavigate({ view: 'favorites' })}
            >
              <Heart size={20} fill="currentColor" aria-hidden />
              {favorites > 0 && <span className={s.count}>{favorites}</span>}
            </button>
          </div>
        </div>
      </header>
      {menu && (
        <SiteMenu
          initialPane={menu.pane}
          route={route}
          brands={brands}
          favorites={favorites}
          prefs={prefs}
          onPrefs={onPrefs}
          onNavigate={onNavigate}
          onClose={() => onMenu(null)}
        />
      )}
      {searching && (
        <SearchPanel
          initial={route.view === 'home' ? route.q : ''}
          brands={brands}
          scope={priceScope(prefs)}
          onNavigate={onNavigate}
          onClose={() => onSearching(false)}
        />
      )}
    </>
  );
}
