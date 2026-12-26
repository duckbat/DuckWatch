'use client';
import { useId, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { cn } from './ui';

type Item = { question: string; answer: ReactNode };

/** Questions that open to their answers, one at a time. */
export default function Questions({ items }: { items: Item[] }) {
  const [open, setOpen] = useState<string>();
  return (
    <div className="divide-y divide-line">
      {items.map((item) => (
        <Row
          key={item.question}
          {...item}
          open={open === item.question}
          onToggle={() => setOpen(open === item.question ? undefined : item.question)}
        />
      ))}
    </div>
  );
}

function Row({ question, answer, open, onToggle }: Item & { open: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <div>
      <h4 className="m-0">
        <button
          type="button"
          className="group flex min-h-14 w-full items-center gap-3 rounded-none py-3 text-left text-[15px] leading-snug font-medium"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
        >
          <Plus
            size={16}
            strokeWidth={1.75}
            className={cn(
              'shrink-0 opacity-40 transition duration-400 group-hover:opacity-100 motion-reduce:transition-none',
              open && '-rotate-45',
            )}
            aria-hidden
          />
          {question}
        </button>
      </h4>
      {/* A row growing from 0fr to 1fr animates to the answer's own height. */}
      <div
        id={id}
        inert={!open}
        className={cn(
          'grid transition-[grid-template-rows] duration-400 ease-[cubic-bezier(0.76,0,0.24,1)] motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="overflow-hidden">
          <div className="pb-6 pl-7 text-[14px] leading-[1.65] text-ink-2 [&_a]:text-ink [&_a]:underline [&_a:hover]:text-accent-text [&_p]:m-0 [&_p+p]:mt-3">
            {answer}
          </div>
        </div>
      </div>
    </div>
  );
}
