'use client';
import { useEffect, type ButtonHTMLAttributes, type ReactNode, type RefObject } from 'react';
import { cn, overlay as s } from './styles';

type Props = {
  /** Close with `closeOverlay(dialog)`, so it can move out and focus goes back to where it was. */
  dialog: RefObject<HTMLDialogElement | null>;
  label: string;
  /** Runs after the overlay has closed, whichever way that happened. */
  onClose: () => void;
  children: ReactNode;
};

/** Lets the overlay move out, then closes it. */
export async function closeOverlay({ current: dialog }: RefObject<HTMLDialogElement | null>) {
  if (!dialog || dialog.dataset.closing) return;
  dialog.dataset.closing = 'true';
  // A loader inside runs forever, so only wait for what ends.
  const ending = dialog
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
  await Promise.allSettled(ending.map((a) => a.finished));
  dialog.close();
}

/** Sits where the header's Menu button is: its two lines cross into an X, and part again on closing. */
export function CloseButton({
  label,
  onClick,
  className,
  ...props
}: { label: string; onClick: () => void; className?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={cn(s.close, className)} aria-label={label} {...props} onClick={onClick}>
      <span className={s.cross} aria-hidden>
        <span className={cn(s.line, s.lineDown)} />
        <span className={cn(s.line, s.lineUp)} />
      </span>
      <span className="max-[760px]:hidden">Close</span>
    </button>
  );
}

/**
 * A full-screen modal over the blurred page. The browser's own <dialog> keeps focus inside, closes on Escape and
 * returns focus to the button that opened it.
 */
export default function Overlay({ dialog, label, onClose, children }: Props) {
  useEffect(() => {
    dialog.current?.showModal();
    const field = dialog.current?.querySelector<HTMLInputElement>('[data-autofocus]');
    if (field) field.select();
    // Otherwise the browser focuses the close button, which then opens with an outline around it.
    else dialog.current?.focus();
  }, [dialog]);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      tabIndex={-1}
      className={s.dialog}
      onClose={onClose}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        closeOverlay(dialog);
      }}
      onClick={(e) => e.target === e.currentTarget && closeOverlay(dialog)}
    >
      {children}
    </dialog>
  );
}
