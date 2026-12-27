import type { ReactNode } from 'react';
import { cn } from './ui';

/** Content that slides open and shut. A row growing from 0fr to 1fr animates to the content's own height. */
export default function Unfold({ id, open, children }: { id?: string; open: boolean; children: ReactNode }) {
  return (
    <div
      id={id}
      inert={!open}
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none',
        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0',
      )}
    >
      <div className="min-h-0 min-w-0 overflow-y-clip">{children}</div>
    </div>
  );
}
