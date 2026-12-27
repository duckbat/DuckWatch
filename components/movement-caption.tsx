import type { ReactNode } from 'react';
import { cn } from './ui';

type Props = {
  title: string;
  text: ReactNode;
  /** Leaves out the text on a phone, to make room. */
  short?: boolean;
  children: ReactNode;
};

/** What the movement shows, in the lower left corner of its picture, with buttons to the right. */
export default function MovementCaption({ title, text, short, children }: Props) {
  return (
    <div className="pointer-events-none absolute inset-x-[max(32px,calc(50vw-608px))] bottom-7 grid grid-cols-[340px_1fr] items-center gap-x-4 max-[760px]:inset-x-4 max-[760px]:bottom-6 max-[760px]:grid-cols-[1fr_auto]">
      <h2 key={title} className="m-0 animate-fade-in text-[19px] leading-tight">
        {title}
      </h2>
      <p
        key={`${title} text`}
        className={cn(
          'col-start-1 mt-1.5 mb-0 animate-fade-in text-[14px] leading-[1.6] text-ink-2 max-[760px]:col-span-2 max-[760px]:mt-0.5',
          short && 'max-[760px]:hidden',
        )}
      >
        {text}
      </p>
      <div className="pointer-events-auto col-start-2 row-span-2 row-start-1 flex items-center gap-2 self-end justify-self-end max-[760px]:row-end-2 max-[760px]:gap-0">
        {children}
      </div>
    </div>
  );
}
