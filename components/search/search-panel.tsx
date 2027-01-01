'use client';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { money, type Model } from '../../lib/market';
import BalanceSpring from '../loader/balance-spring';
import type { Route } from '../state/route';
import { readSavedList, save } from '../state/storage';
import type { BrandFacet } from '../state/types';
import Overlay, { CloseButton, closeOverlay } from '../ui/overlay';
import { cn, ui } from '../ui/styles';
import WatchPhoto from '../watch-card/watch-photo';
import { Highlight } from './highlight';
import { searchPanel as s } from './styles';
import MobileSearchHead from '../mobile/search-head';

type Option = { type: 'query'; label: string } | { type: 'brand'; label: string } | { type: 'model'; model: Model };

type Props = {
  initial?: string;
  brands: BrandFacet[];
  /** Which prices to show: see priceScope. */
  scope: string;
  onNavigate: (r: Route) => void;
  onClose: () => void;
};

const popularSearches = [
  'Rolex Submariner',
  'Omega Speedmaster',
  'Tudor Black Bay',
  'Rolex Datejust 36',
  'Cartier Santos',
  'Seiko Prospex',
];

const RECENT_KEY = 'duckwatch:recent-searches';

const readRecent = () => readSavedList(RECENT_KEY).slice(0, 5);
const pushRecent = (q: string) =>
  save(RECENT_KEY, [q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5));
function forgetRecent() {
  try {
    localStorage.removeItem(RECENT_KEY);
  } catch {}
}

/** The search that opens from the header: one field over the page, with shortcuts until something is typed. */
export default function SearchPanel({ initial = '', brands, scope, onNavigate, onClose }: Props) {
  const [value, setValue] = useState(initial);
  const [active, setActive] = useState(-1);
  const [found, setFound] = useState<{ search: string; models: Model[]; failed?: boolean }>({ search: '', models: [] });
  const [recent, setRecent] = useState(readRecent);
  const [tracked, setTracked] = useState<Model[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => closeOverlay(dialog);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  // Shown before typing: the watches with the most market data.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog?popular=1&limit=4&${scope}`, { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: Model[] }>) : null))
      .then((d) => setTracked(d?.items || []))
      .catch(() => {});
    return () => controller.abort();
  }, [scope]);

  const q = value.trim();
  const search = `${new URLSearchParams({ q, limit: '6' })}&${scope}`;
  const enough = q.length >= 2;
  // Until the new results arrive, the earlier ones stay.
  const models = enough ? found.models : [];
  const loading = enough && found.search !== search;
  useEffect(() => {
    if (!enough) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/catalog?${search}`, { signal: controller.signal })
        .then(async (r) => {
          if (!r.ok) throw new Error(String(r.status));
          const { items = [] } = (await r.json()) as { items?: Model[] };
          setFound({ search, models: items });
          // Another watch may now be where the highlight was.
          setActive(-1);
        })
        .catch(() => {
          if (!controller.signal.aborted) setFound({ search, models: [], failed: true });
        });
    }, 140);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, enough]);

  const brandMatches = q
    ? brands
        .filter((b) => b.brand.toLowerCase().includes(q.toLowerCase()))
        .sort(
          (a, b) =>
            Number(b.brand.toLowerCase().startsWith(q.toLowerCase())) -
              Number(a.brand.toLowerCase().startsWith(q.toLowerCase())) || b.count - a.count,
        )
        .slice(0, 3)
    : [];
  const options: Option[] = q
    ? [
        { type: 'query', label: q },
        ...brandMatches.map((b) => ({ type: 'brand' as const, label: b.brand })),
        ...models.map((model) => ({ type: 'model' as const, model })),
      ]
    : [
        ...recent.map((label) => ({ type: 'query' as const, label })),
        ...popularSearches
          .filter((s) => !recent.includes(s))
          .slice(0, (tracked.length ? 3 : 6) - Math.min(recent.length, 3))
          .map((label) => ({ type: 'query' as const, label })),
        ...tracked.map((model) => ({ type: 'model' as const, model })),
      ];

  function choose(option: Option) {
    close();
    if (option.type === 'brand') onNavigate({ view: 'home', brand: option.label });
    else if (option.type === 'model') onNavigate({ view: 'watch', id: option.model.id });
    else {
      pushRecent(option.label);
      onNavigate({ view: 'home', q: option.label });
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!options.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const next = active < 0 && step < 0 ? options.length - 1 : (active + step + options.length) % options.length;
    setActive(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
  }

  /** The heading above an option, when it starts a new group. */
  function groupOf(i: number) {
    const o = options[i];
    if (o.type === 'query') return q ? '' : i < recent.length ? 'Recent searches' : 'Popular searches';
    return o.type === 'brand' ? 'Brands' : q ? 'Watches' : 'Most tracked watches';
  }

  return (
    <Overlay dialog={dialog} label="Search" onClose={onClose}>
      {/* Stays exactly over the page's own bar while the panel unrolls under it. */}
      <div className={s.top} data-search-top="">
        <div className={ui.topBar}>
          <CloseButton label="Close search" className="-ml-3 justify-self-start" onClick={close} />
          <img src="/logo.webp" width={46} height={46} alt="" />
        </div>
      </div>
      <div className={s.panel} data-search-panel="">
        <MobileSearchHead onClose={close} />
        <div className={s.scroller}>
          <div className={s.content} data-search-content="">
            <form
              role="search"
              data-search-form=""
              className={s.form}
              onSubmit={(e) => {
                e.preventDefault();
                if (active >= 0) choose(options[active]);
                else if (q) choose({ type: 'query', label: q });
              }}
            >
              <Search size={17} strokeWidth={1.5} className="shrink-0" aria-hidden />
              <input
                ref={inputRef}
                data-autofocus
                className={s.input}
                role="combobox"
                aria-expanded={options.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                aria-label="Search by brand, model or reference"
                placeholder="Search"
                value={value}
                maxLength={200}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setValue(e.target.value);
                  setActive(-1);
                }}
                onKeyDown={onKeyDown}
              />
              {value && (
                <button
                  type="button"
                  className={s.clear}
                  aria-label="Clear search"
                  onClick={() => {
                    setValue('');
                    setActive(-1);
                    inputRef.current?.focus();
                  }}
                >
                  <span className={s.clearIcon}>
                    <X size={11} strokeWidth={3} aria-hidden />
                  </span>
                </button>
              )}
            </form>

            <ul className={s.list} role="listbox" id={listId} aria-label="Search suggestions">
              {options.map((o, i) => {
                const group = groupOf(i);
                return (
                  <Fragment key={o.type === 'model' ? o.model.id : `${o.type}-${o.label}`}>
                    {(i === 0 || groupOf(i - 1) !== group) && (
                      <li className={cn(s.groupLabel, s.groupHead, !group && 'p-0 pt-4')} role="presentation">
                        {group}
                        {group === 'Recent searches' && (
                          <button
                            type="button"
                            className={ui.textBtn}
                            aria-label="Clear recent searches"
                            onClick={() => {
                              forgetRecent();
                              setRecent([]);
                              setActive(-1);
                              inputRef.current?.focus();
                            }}
                          >
                            Clear
                          </button>
                        )}
                      </li>
                    )}
                    <li
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={i === active}
                      className={cn(s.option, i === active && 'bg-[#f5f4f2] text-ink')}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(o)}
                    >
                      {o.type === 'model' ? (
                        <>
                          <span className={s.thumb}>
                            <WatchPhoto model={o.model} credit={false} className="p-[3px]" />
                          </span>
                          <span className={s.optionText}>
                            <Highlight text={`${o.model.brand} ${o.model.name}`} query={q} />
                            <small>
                              Ref. <Highlight text={o.model.reference} query={q} />
                              {o.model.nickname && (
                                <>
                                  {' · '}
                                  <Highlight text={o.model.nickname} query={q} />
                                </>
                              )}
                              {o.model.variants && o.model.variants > 1 ? ` · ${o.model.variants} variants` : ''}
                            </small>
                          </span>
                          {o.model.market && (
                            <span className={s.price}>{money(o.model.market.price, o.model.market.currency)}</span>
                          )}
                        </>
                      ) : (
                        <span className={s.optionText}>
                          {o.type === 'brand' ? (
                            <Highlight text={o.label} query={q} />
                          ) : q ? (
                            <>
                              Search for “<strong>{o.label}</strong>”
                            </>
                          ) : (
                            o.label
                          )}
                        </span>
                      )}
                    </li>
                  </Fragment>
                );
              })}
            </ul>
            {enough &&
              !models.length &&
              (loading ? (
                <BalanceSpring label="Finding watches…" className="min-h-48" />
              ) : (
                <p className={s.note} role="status">
                  {found.failed ? 'Could not search right now. Please try again.' : 'No matching watches.'}
                </p>
              ))}
          </div>
        </div>
      </div>
    </Overlay>
  );
}
