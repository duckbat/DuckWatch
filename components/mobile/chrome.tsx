'use client';
import { useEffect } from 'react';
import type { Route } from '../state/route';
import TabBar from './tab-bar';

type Props = {
  route: Route;
  exhibit: boolean;
  searching: boolean;
  menuOpen: boolean;
  favorites: number;
  onNavigate: (r: Route) => void;
  onSearch: () => void;
  onMenu: () => void;
};

/** Phone chrome: bottom tabs, and a flag so exhibit pages can fill the screen. */
export default function MobileChrome({
  route,
  exhibit,
  searching,
  menuOpen,
  favorites,
  onNavigate,
  onSearch,
  onMenu,
}: Props) {
  useEffect(() => {
    document.documentElement.toggleAttribute('data-exhibit', exhibit);
    return () => {
      document.documentElement.removeAttribute('data-exhibit');
    };
  }, [exhibit]);
  if (exhibit) return null;
  return (
    <TabBar
      route={route}
      searching={searching}
      menuOpen={menuOpen}
      favorites={favorites}
      onNavigate={onNavigate}
      onSearch={onSearch}
      onMenu={onMenu}
    />
  );
}
