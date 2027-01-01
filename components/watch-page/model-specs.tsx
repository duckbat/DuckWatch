'use client';
import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Model } from '../../lib/market';
import { Modal } from '../ui/modal';
import { cn, ui } from '../ui/styles';
import { modelSpecs as s } from './styles';

type CatalogModel = Model & { family?: string; sourceUrl?: string };

/** Catalog facts for a reference and its dial/bracelet variants. Only fields the catalog actually has are shown. */
export default function ModelSpecs({
  model,
  onClose,
  onOpen,
}: {
  model: CatalogModel;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const [variants, setVariants] = useState<CatalogModel[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog?${new URLSearchParams({ variants: model.id })}`, { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: CatalogModel[] }>) : null))
      .then((d) => setVariants(d?.items || []))
      .catch(() => {});
    return () => controller.abort();
  }, [model.id]);

  const rows: [string, React.ReactNode][] = [
    ['Brand', model.brand],
    ['Collection', model.family || '—'],
    [
      variants.length > 1 ? 'References' : 'Reference',
      variants.length > 1 ? (
        <span className={s.options}>
          {variants.map((v) => (
            <button
              key={v.id}
              className={cn(s.option, v.id === model.id && s.optionOn)}
              onClick={() => v.id !== model.id && onOpen(v.id)}
              title={v.label || v.name}
            >
              {v.reference}
            </button>
          ))}
        </span>
      ) : (
        model.reference
      ),
    ],
    ['Model', model.name],
    ['Case diameter', model.size || '—'],
  ];

  return (
    <Modal label="Model specifications" className="w-[min(560px,100%)]" onClose={onClose}>
      <h2 className="mb-[18px]">Model specifications</h2>
      <table className={s.table}>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {model.sourceUrl && (
        <a className={cn(ui.textBtn, 'mt-3.5 inline-flex')} href={model.sourceUrl} target="_blank" rel="noreferrer">
          Full specifications on Timepiecepedia <ArrowUpRight size={13} />
        </a>
      )}
    </Modal>
  );
}
