'use client';
import type { CSSProperties, ReactNode } from 'react';
import { Globe2 } from 'lucide-react';
import type { MenuPane } from '../menu/site-menu';
import { regionNames, type Prefs } from '../state/prefs';
import { forBrowser, routeUrl, type Route } from '../state/route';
import FloatingToy from './floating-toy';
import { siteFooter as s } from './styles';
import { backWave } from './waves';
import { socials } from '../ui/socials';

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
    <footer data-phone-footer="" className={s.footer}>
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
          <img
            className={s.duck}
            src="/logo-name.webp"
            srcSet="/logo-name.webp 416w, /logo-name@2x.webp 832w"
            sizes="104px"
            width={104}
            height={123}
            alt="DuckWatch"
          />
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
