'use client';
import { useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Globe2 } from 'lucide-react';
import { regionNames, type Prefs } from '../state/prefs';
import type { Route } from '../state/route';
import type { BrandFacet } from '../state/types';
import Overlay, { CloseButton, closeOverlay } from '../ui/overlay';
import { cn } from '../ui/styles';
import { BrandsPane } from './brands-pane';
import { AboutPane, PrivacyPane, SourcesPane } from './info-panes';
import { MarketPane } from './market-pane';
import { ModelsPane } from './models-pane';
import { PopularPane } from './popular-pane';
import { menuPane, siteMenu as s } from './styles';
import { socials } from '../ui/socials';

export type MenuPane = 'brands' | 'popular' | 'about' | 'sources' | 'privacy' | 'market';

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
  const section = (active = false) => cn(s.section, active && s.sectionOpen);
  const arrow = <ChevronRight size={18} className={s.sectionArrow} aria-hidden />;
  const paneButton = (id: MenuPane, label: string) => (
    <button type="button" className={section(pane === id)} aria-expanded={pane === id} onClick={() => show(id)}>
      {label} {arrow}
    </button>
  );

  return (
    <Overlay dialog={dialog} label="Menu" onClose={onClose}>
      {/* --edge is the header's own left margin, so Close lands exactly on Menu and the list lines up below it. */}
      <div className={s.menu}>
        <CloseButton label="Close menu" className={s.close} data-menu-close="" onClick={close} />
        <div className={s.panels}>
          <nav aria-label="Main" data-menu-sections="" className={cn(s.sections, chosen && 'max-[760px]:hidden')}>
            {paneButton('brands', 'Brands and models')}
            {paneButton('popular', 'Popular watches')}
            <button type="button" className={section()} onClick={() => go({ view: 'favorites' })}>
              <span>Favourites{favorites > 0 && <span className={s.sectionNote}>{favorites}</span>}</span>
            </button>
            <button type="button" className={section()} onClick={() => go({ view: 'museum' })}>
              Museum
            </button>
            {paneButton('sources', 'Marketplace sources')}
            {paneButton('about', 'How prices work')}
            {paneButton('privacy', 'Privacy')}
            <button
              type="button"
              className={cn(s.region, pane === 'market' && s.sectionOpen)}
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
            <img className={s.duck} src="/logo.webp" width={52} height={84} alt="" />
            <div className={s.socials}>
              {socials.map(({ label, href, icon }) => (
                <a key={label} className={s.social} href={href} target="_blank" rel="noreferrer" aria-label={label}>
                  <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
                    <path d={icon} />
                  </svg>
                </a>
              ))}
            </div>
          </nav>

          <div key={`${pane}-${brand}`} data-menu-pane="" className={cn(s.pane, !chosen && 'max-[760px]:hidden')}>
            {!(pane === 'brands' && brand) && (
              <button
                type="button"
                className={cn(menuPane.back, 'min-[761px]:hidden')}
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
            ) : pane === 'privacy' ? (
              <PrivacyPane />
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
