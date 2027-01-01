'use client';
import { Heart, House, Landmark, Menu, Search } from 'lucide-react';
import { forBrowser, routeUrl, type Route } from '../state/route';
import { cn } from '../ui/styles';
import { mobile as s } from './styles';

type Props = {
  route: Route;
  searching: boolean;
  menuOpen: boolean;
  favorites: number;
  onNavigate: (r: Route) => void;
  onSearch: () => void;
  onMenu: () => void;
};

const tab = (on: boolean) => cn(s.tab, on && s.tabOn);

/** Bottom navigation for iPhone-sized viewports. Desktop keeps the top bar. */
export default function TabBar({ route, searching, menuOpen, favorites, onNavigate, onSearch, onMenu }: Props) {
  const home = route.view === 'home' && !route.q && !route.brand;
  const results = route.view === 'home' && !!(route.q || route.brand);
  return (
    <nav className={s.tabBar} aria-label="Main" data-phone-tabs="">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the page has its own routing; Link would add a second */}
      <a
        href="/"
        aria-label="Home"
        aria-current={home ? 'page' : undefined}
        className={tab(home)}
        onClick={(e) => {
          if (forBrowser(e)) return;
          e.preventDefault();
          onNavigate({ view: 'home' });
        }}
      >
        <House className={s.icon} strokeWidth={home ? 2.4 : 2} aria-hidden />
        Home
      </a>
      <button
        type="button"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-current={searching || results ? 'page' : undefined}
        className={tab(searching || results)}
        onClick={onSearch}
      >
        <Search className={s.icon} strokeWidth={searching || results ? 2.4 : 2} aria-hidden />
        Search
      </button>
      <a
        href={routeUrl({ view: 'museum' })}
        aria-label="Museum"
        aria-current={route.view === 'museum' && !route.id ? 'page' : undefined}
        className={tab(route.view === 'museum')}
        onClick={(e) => {
          if (forBrowser(e)) return;
          e.preventDefault();
          onNavigate({ view: 'museum' });
        }}
      >
        <Landmark className={s.icon} strokeWidth={route.view === 'museum' ? 2.4 : 2} aria-hidden />
        Museum
      </a>
      <button
        type="button"
        aria-label={`Favourites (${favorites})`}
        aria-current={route.view === 'favorites' ? 'page' : undefined}
        className={tab(route.view === 'favorites')}
        onClick={() => onNavigate({ view: 'favorites' })}
      >
        <Heart className={s.icon} fill="currentColor" aria-hidden />
        {favorites > 0 && <span className={s.count}>{favorites}</span>}
        Favourites
      </button>
      <button
        type="button"
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-current={menuOpen ? 'page' : undefined}
        className={tab(menuOpen)}
        onClick={onMenu}
      >
        <Menu className={s.icon} strokeWidth={menuOpen ? 2.4 : 2} aria-hidden />
        Menu
      </button>
    </nav>
  );
}
