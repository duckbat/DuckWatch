'use client';
import { useId, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '../ui/styles';
import Unfold from '../ui/unfold';
import { questions as s } from './styles';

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
        <button type="button" className={s.question} aria-expanded={open} aria-controls={id} onClick={onToggle}>
          <Plus size={16} strokeWidth={1.75} className={cn(s.plus, open && '-rotate-45')} aria-hidden />
          {question}
        </button>
      </h4>
      <Unfold id={id} open={open}>
        <div className={s.answer}>{answer}</div>
      </Unfold>
    </div>
  );
}
