import type { ReactNode } from 'react';
import type { Model } from '../../lib/market';
import { splitName } from '../../lib/watch-name';
import { cn, paper } from '../ui/styles';
import { museumLabel as s } from './styles';

type Props = { model: Model; small?: boolean; className?: string; children: ReactNode };

/**
 * Set like the label next to a museum painting: maker, title and size, materials, and `children` in small print.
 * small: for a small canvas, without the materials.
 */
export default function MuseumLabel({ model, small, className, children }: Props) {
  const { title, detail } = splitName(model);
  const size = parseFloat(model.size);
  return (
    <span className={cn(paper, 'leading-[1.35]', small ? s.small : s.large, className)}>
      <strong className={s.brand}>{model.brand}</strong>
      <span className="line-clamp-2">
        <strong className="font-bold italic">{title}</strong>
        {/* Many names already end with the size: "Datejust 41". */}
        {size > 0 && !title.includes(String(size)) && `, ${size}\u00a0mm`}
      </span>
      {!small && detail && <span className={s.materials}>{detail.replaceAll(' · ', ', ')}</span>}
      <span className={cn(s.fine, small ? 'mt-1' : 'mt-1.5')}>{children}</span>
    </span>
  );
}
