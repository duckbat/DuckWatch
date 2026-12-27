'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { Heart, Search } from 'lucide-react';
import SearchPanel from './search-panel';
import SiteMenu, { type MenuPane } from './site-menu';
import { priceScope, type BrandFacet, type Prefs, type Route } from './shared';
import { cn } from './ui';

const iconButton = 'relative grid size-11 place-items-center rounded-full hover:text-bronze';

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
    const onScroll = () => {
      bar.current!.style.setProperty('--glass', overCover ? String(Math.min(1, scrollY / GLASS_DISTANCE)) : '1');
      setScrolled(scrollY > GLASS_DISTANCE / 2);
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [overCover]);
  const clear = overCover && !scrolled;
  return (
    <>
      <header
        ref={bar}
        className={cn(
          'sticky top-0 z-40 bg-white/[calc(var(--glass,1)*50%)] backdrop-blur-[calc(var(--glass,1)*24px)] backdrop-saturate-[calc(1+var(--glass,1)*0.5)] transition-[color] duration-300',
          clear && 'text-white',
        )}
      >
        <div className="mx-auto grid h-[70px] max-w-[1280px] grid-cols-[1fr_auto_1fr] items-center px-8 max-[760px]:h-16 max-[760px]:px-4">
          <button
            type="button"
            className="-ml-3 flex h-11 items-center gap-3 justify-self-start rounded-full px-3 text-[14px] font-medium hover:text-bronze"
            aria-label="Menu"
            aria-haspopup="dialog"
            onClick={() => onMenu({ pane: null })}
          >
            <span className="flex w-5 flex-col gap-[6px]" aria-hidden>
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
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigate({ view: 'home' });
            }}
          >
            <img src="/logo.webp" width={46} height={46} alt="" />
          </a>
          <div className="-mr-3 flex gap-2 justify-self-end max-[760px]:gap-0">
            <button
              type="button"
              className={iconButton}
              aria-label="Search"
              aria-haspopup="dialog"
              onClick={() => onSearching(true)}
            >
              <Search size={20} strokeWidth={2.4} aria-hidden />
            </button>
            <button
              type="button"
              className={iconButton}
              aria-label={`Favourites (${favorites})`}
              aria-current={route.view === 'favorites' ? 'page' : undefined}
              onClick={() => onNavigate({ view: 'favorites' })}
            >
              <Heart size={20} fill="currentColor" aria-hidden />
              {favorites > 0 && (
                <span className="absolute top-0.5 right-0 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent">
                  {favorites}
                </span>
              )}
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
