import type { ReactNode } from 'react';
import { cn } from '../ui/styles';
import { movementCaption as s } from './styles';

type Props = {
  title: string;
  text: ReactNode;
  /** Leaves out the text on a phone, to make room. */
  short?: boolean;
  /** Stands under the text. */
  more?: ReactNode;
  children: ReactNode;
};

/** What the movement shows, in the lower left corner of its picture, with buttons to the right. */
export default function MovementCaption({ title, text, short, more, children }: Props) {
  return (
    <div className={s.caption}>
      <h2 key={title} className={s.title}>
        {title}
      </h2>
      <p key={`${title} text`} className={cn(s.about, short && 'max-[760px]:hidden')}>
        {text}
      </p>
      {more}
      <div className={s.actions}>{children}</div>
    </div>
  );
}
