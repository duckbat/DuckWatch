import type { ReactNode } from 'react';
import { cn, unfold as s } from './styles';

/** Content that slides open and shut. A row growing from 0fr to 1fr animates to the content's own height. */
export default function Unfold({
  id,
  open,
  children,
  className,
}: {
  id?: string;
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div id={id} inert={!open} className={cn(s.fold, open ? 'grid-rows-[1fr]' : s.closed, className)}>
      <div className={s.content}>{children}</div>
    </div>
  );
}
