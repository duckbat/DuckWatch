'use client';
import type { CSSProperties, ReactNode } from 'react';
import { Globe2 } from 'lucide-react';
import FloatingToy from './floating-toy';
import { regionNames, routeUrl, type Prefs, type Route } from './shared';
import type { MenuPane } from './site-menu';
import { backWave } from './waves';

const item = 'inline-flex items-center gap-2 py-[3px] text-[15px] text-ink hover:text-accent-text hover:underline';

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
      <h2 className="mb-1.5 text-[21px] leading-tight font-bold">{title}</h2>
      <ul className="m-0 list-none p-0">{children}</ul>
    </nav>
  );
}

/** The painted footer background with a wavy top edge that throws a shadow on the page above. */
function Water({ rise = 0, shift = 0 }: { rise?: number; shift?: number }) {
  return (
    // The shadow needs its own element: a mask would cut it off.
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 drop-shadow-[0_-5px_9px_rgb(31_30_27/0.16)]"
      style={{ top: -rise }}
    >
      <div
        className="size-full bg-[#f4f2ed] bg-[url(/painting-footer.avif)] bg-cover bg-center [mask:url(/wave.svg)_calc(50%+var(--shift))_0/720px_40px_repeat-x,linear-gradient(#000_0_0)_0_39px/100%_100%_no-repeat] max-[760px]:bg-size-[auto_560px]"
        style={{ '--shift': `${shift}px` } as CSSProperties}
      />
    </div>
  );
}

type Props = { prefs: Prefs; onNavigate: (r: Route) => void; onMenu: (pane: MenuPane) => void };

export default function SiteFooter({ prefs, onNavigate, onMenu }: Props) {
  const link = (label: string, route: Route) => (
    <li>
      <a
        className={item}
        href={routeUrl(route)}
        onClick={(e) => {
          // Keep the browser's own "open in a new tab" clicks.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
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
      <button type="button" className={item} aria-haspopup="dialog" onClick={() => onMenu(pane)}>
        {label}
      </button>
    </li>
  );
  const region = regionNames(prefs.regions);
  return (
    <footer className="relative isolate mt-12 pt-10 text-ink">
      <FloatingToy name="sailboat" className="-z-10" />
      <Water rise={backWave.rise} shift={backWave.shift} />
      {/* Between the two waves, so the front one covers its belly. */}
      <FloatingToy name="duck" className="-z-10" />
      <Water />
      {/* On phones the row below dissolves, so the logo can move under everything else. */}
      <div className="mx-auto max-w-[1280px] px-8 pt-12 pb-7 max-[760px]:flex max-[760px]:flex-col max-[760px]:px-4 max-[760px]:pt-9 max-[760px]:text-right">
        <div className="mb-14 flex items-start justify-between gap-8 max-[760px]:contents">
          <div className="flex gap-x-20 gap-y-9 max-[1000px]:gap-x-10 max-[760px]:mb-10 max-[760px]:flex-col">
            <Column title="Watches">
              {link('Most tracked watches', { view: 'home' })}
              {link('Brands', { view: 'brands' })}
              {link('Favourites', { view: 'favorites' })}
            </Column>
            <Column title="About the prices">
              {menuLink('Marketplace sources', 'sources')}
              {menuLink('How prices work', 'about')}
            </Column>
            <Column title="Follow">
              {socials.map(({ label, href, icon }) => (
                <li key={label}>
                  <a className={item} href={href} target="_blank" rel="noreferrer">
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
            className="h-auto w-26 shrink-0 max-[760px]:order-last max-[760px]:mt-9 max-[760px]:self-center"
            src="/logo-name.svg"
            width={104}
            height={123}
            alt="DuckWatch"
          />
        </div>
        <div className="border-t border-ink/15 pt-6">
          <button
            type="button"
            className="flex items-center gap-2 text-[13px] hover:text-accent-text max-[760px]:ml-auto"
            aria-haspopup="dialog"
            aria-label={`Region and currency: ${region}, ${prefs.currency}`}
            onClick={() => onMenu('market')}
          >
            <Globe2 size={17} aria-hidden />
            {region} · {prefs.currency}
          </button>
          <p className="mt-9 mb-0 text-center text-[13px] leading-[1.6] max-[760px]:mt-7 max-[760px]:text-right">
            Watch catalog:{' '}
            <a
              className="underline hover:text-accent-text"
              href="https://github.com/timepiecepedia/timepiecepedia-data"
              target="_blank"
              rel="noreferrer"
            >
              Timepiecepedia (CC0)
            </a>
            . Prices are observations, not appraisals.
          </p>
        </div>
      </div>
    </footer>
  );
}
