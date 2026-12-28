'use client';
import { cn, loadFailed as s, ui } from './styles';

type Props = { what?: string; onRetry: () => void; className?: string };

/** Shown instead of an empty list when loading it failed. */
export default function LoadFailed({ what = 'watches', onRetry, className }: Props) {
  return (
    <div className={cn(s.row, className)} role="alert">
      Could not load {what}.
      <button type="button" className={ui.button} onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
