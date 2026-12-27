'use client';
import { useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { cn, ui } from './ui';
import Unfold from './unfold';

export type SourceLine = { id: string; name: string; detail: string; url: string; title?: string };

/** Marketplaces, each with a link to its site. */
export default function SourceList({ sources }: { sources: SourceLine[] }) {
  return (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {sources.map((s) => (
        <li key={s.id}>
          <a
            className="group flex items-center justify-between gap-3 py-2.5"
            href={s.url}
            target="_blank"
            rel="noreferrer"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-medium group-hover:text-accent-text">{s.name}</span>
              <span className="block text-[13px] text-ink-2">{s.detail}</span>
            </span>
            <ArrowUpRight size={15} className="shrink-0 text-muted group-hover:text-accent-text" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The same on one short line each, in as many columns as fit. */
function CompactSourceList({ sources }: { sources: SourceLine[] }) {
  return (
    // Every line has a border on top; those of the first row are cut off.
    <div className="@container overflow-hidden">
      <ul className="-mt-px mb-0 grid list-none gap-x-5 p-0 @xs:grid-cols-2 @lg:grid-cols-3">
        {sources.map((s) => (
          <li key={s.id} className="min-w-0 border-t border-line">
            <a
              className="flex items-baseline justify-between gap-2 py-[5px] text-[13px] leading-[1.45] hover:text-accent-text focus-visible:-outline-offset-2 max-[760px]:py-1.5"
              href={s.url}
              target="_blank"
              rel="noreferrer"
              title={s.title}
            >
              <span className="truncate font-medium">{s.name}</span>
              <span className="shrink-0 text-xs text-muted">{s.detail}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

type SourcesLineProps = {
  /** How fresh the prices are. */
  children: ReactNode;
  /** null: not known yet. */
  sources: SourceLine[] | null;
  note: ReactNode;
};

/**
 * The status of the prices, which opens to the sources they come from.
 * It keeps track of that itself: drawing the whole page with its charts again would hold up the slide.
 */
export function SourcesLine({ children, sources, note }: SourcesLineProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div
        className="mx-0.5 mt-5 mb-0 flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 text-[13px] text-muted"
        role="status"
      >
        <span className="flex min-w-0 items-center gap-3">{children}</span>
        {sources && (
          <button className={ui.textBtn} aria-expanded={open} aria-controls="sources" onClick={() => setOpen(!open)}>
            Sources{' '}
            <ChevronDown
              size={13}
              className={cn('transition-transform duration-500 motion-reduce:transition-none', open && 'rotate-180')}
            />
          </button>
        )}
      </div>
      {sources && (
        <Unfold id="sources" open={open}>
          <div className="mx-0.5 pt-2">
            <CompactSourceList sources={sources} />
            {note && <p className={cn(ui.fine, 'mt-2 mb-0')}>{note}</p>}
          </div>
        </Unfold>
      )}
    </>
  );
}
