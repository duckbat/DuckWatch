'use client';
import type { CSSProperties, ReactNode } from 'react';
import { Globe2 } from 'lucide-react';
import type { MenuPane } from '../menu/site-menu';
import { regionNames, type Prefs } from '../state/prefs';
import { forBrowser, routeUrl, type Route } from '../state/route';
import FloatingToy from './floating-toy';
import { siteFooter as s } from './styles';
import { backWave } from './waves';

// lucide-react has no brand logos, so these are drawn here.
const socials = [
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/dangchan/',
    icon: 'M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM2.8 9.8h4.4V22H2.8V9.8zm7 0H14v1.7h.06c.59-1.1 2.02-2.2 4.16-2.2 4.38 0 5.28 2.7 5.28 6.3V22h-4.4v-5.7c0-1.36-.03-3.1-1.95-3.1-1.96 0-2.26 1.48-2.26 3V22H9.8V9.8z',
  },
  {
    label: 'GitHub',
    href: 'https://github.com/duckbat',
    icon: 'M12 .3a12 12 0 0 0-3.8 23.38c.6.12.82-.26.82-.57l-.02-2.04c-3.34.73-4.04-1.6-4.04-1.6-.55-1.4-1.33-1.77-1.33-1.77-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.02 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.81 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3',
  },
];

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title}>
      <h2 className={s.columnTitle}>{title}</h2>
      <ul className={s.list}>{children}</ul>
    </nav>
  );
}

/** The painted footer background with a wavy top edge that throws a shadow on the page above. */
function Water({ rise = 0, shift = 0 }: { rise?: number; shift?: number }) {
  return (
    // The shadow needs its own element: a mask would cut it off.
    <div aria-hidden className={s.shore} style={{ top: -rise }}>
      <div className={s.painting} style={{ '--shift': `${shift}px` } as CSSProperties} />
    </div>
  );
}

type Props = { prefs: Prefs; onNavigate: (r: Route) => void; onMenu: (pane: MenuPane) => void };

export default function SiteFooter({ prefs, onNavigate, onMenu }: Props) {
  const link = (label: string, route: Route) => (
    <li>
      <a
        className={s.item}
        href={routeUrl(route)}
        onClick={(e) => {
          if (forBrowser(e)) return;
          e.preventDefault();
          onNavigate(route);
        }}
      >
        {label}
      </a>
    </li>
  );
  const menuLink = (label: string, pane: MenuPane) => (
    <li>
      <button type="button" className={s.item} aria-haspopup="dialog" onClick={() => onMenu(pane)}>
        {label}
      </button>
    </li>
  );
  const region = regionNames(prefs.regions);
  return (
    <footer className={s.footer}>
      <FloatingToy name="sailboat" className="-z-10" />
      <Water rise={backWave.rise} shift={backWave.shift} />
      {/* Between the two waves, so the front one covers its belly. */}
      <FloatingToy name="duck" className="-z-10" />
      <Water />
      {/* On phones the row below dissolves, so the logo can move under everything else. */}
      <div className={s.content}>
        <div className={s.top}>
          <div className={s.columns}>
            <Column title="Watches">
              {link('Most tracked watches', { view: 'home' })}
              {link('Brands', { view: 'brands' })}
              {link('Favourites', { view: 'favorites' })}
              {link('Museum', { view: 'museum' })}
            </Column>
            <Column title="About the prices">
              {menuLink('Marketplace sources', 'sources')}
              {menuLink('How prices work', 'about')}
              {menuLink('Privacy', 'privacy')}
            </Column>
            <Column title="Follow">
              {socials.map(({ label, href, icon }) => (
                <li key={label}>
                  <a className={s.item} href={href} target="_blank" rel="noreferrer">
                    <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor" aria-hidden>
                      <path d={icon} />
                    </svg>
                    {label}
                  </a>
                </li>
              ))}
            </Column>
          </div>
          <img className={s.duck} src="/logo-name.svg" width={104} height={123} alt="DuckWatch" />
        </div>
        <div className={s.bottom}>
          <button
            type="button"
            className={s.region}
            aria-haspopup="dialog"
            aria-label={`Region and currency: ${region}, ${prefs.currency}`}
            onClick={() => onMenu('market')}
          >
            <Globe2 size={17} aria-hidden />
            {region} · {prefs.currency}
          </button>
          <p className={s.legal}>
            Watch catalog:{' '}
            <a
              className={s.legalLink}
              href="https://github.com/timepiecepedia/timepiecepedia-data"
              target="_blank"
              rel="noreferrer"
            >
              Timepiecepedia (CC0)
            </a>
            . Prices are observations, not appraisals.
            <br />
            DuckWatch is independent and not affiliated with any watch brand. Brand names, logos and photos belong to
            their owners.
          </p>
        </div>
      </div>
    </footer>
  );
}
