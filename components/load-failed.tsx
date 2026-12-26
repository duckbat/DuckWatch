'use client';
import { cn, ui } from './ui';

type Props = { what?: string; onRetry: () => void; className?: string };

/** Shown instead of an empty list when loading it failed. */
export default function LoadFailed({ what = 'watches', onRetry, className }: Props) {
  return (
    <div
      className={cn('my-8 flex flex-wrap items-center justify-center gap-3 text-[14px] text-danger', className)}
      role="alert"
    >
      Could not load {what}.
      <button type="button" className={ui.button} onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
