'use client';
import { useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { cn, sourceList as s, ui } from './styles';
import Unfold from './unfold';

export type SourceLine = { id: string; name: string; detail: string; url: string; title?: string };

/** Marketplaces, each with a link to its site. */
export default function SourceList({ sources }: { sources: SourceLine[] }) {
  return (
    <ul className={s.list}>
      {sources.map((source) => (
        <li key={source.id}>
          <a className={s.source} href={source.url} target="_blank" rel="noreferrer">
            <span className="min-w-0">
              <span className={s.name}>{source.name}</span>
              <span className={s.detail}>{source.detail}</span>
            </span>
            <ArrowUpRight size={15} className={s.arrow} aria-hidden />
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
    <div className={s.compact}>
      <ul className={s.compactList}>
        {sources.map((source) => (
          <li key={source.id} className={s.compactItem}>
            <a className={s.compactLink} href={source.url} target="_blank" rel="noreferrer" title={source.title}>
              <span className="truncate font-medium">{source.name}</span>
              <span className={s.compactDetail}>{source.detail}</span>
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
      <div className={s.foot} role="status">
        <span className={s.updated}>{children}</span>
        {sources && (
          <button className={ui.textBtn} aria-expanded={open} aria-controls="sources" onClick={() => setOpen(!open)}>
            Sources <ChevronDown size={13} className={cn(s.chevron, open && 'rotate-180')} />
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
