'use client';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { X } from 'lucide-react';
import { cn, ui } from './ui';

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
export function CloseButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  const line =
    'absolute inset-x-0 h-[2px] bg-current motion-safe:animate-lines-cross motion-safe:in-data-closing:animate-lines-part';
  return (
    <button
      type="button"
      className={cn(
        'flex h-11 items-center gap-3 rounded-full px-3 text-[14px] font-medium hover:text-accent-text',
        className,
      )}
      aria-label={label}
      onClick={onClick}
    >
      <span className="relative h-2.5 w-5" aria-hidden>
        <span className={cn(line, 'top-0 translate-y-1 rotate-45')} />
        <span className={cn(line, 'bottom-0 -translate-y-1 -rotate-45')} />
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
      className={cn(
        'h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent text-ink outline-none',
        'backdrop:bg-[#23221f4d] backdrop:backdrop-blur-[6px] motion-safe:backdrop:animate-fade-in motion-safe:data-closing:backdrop:animate-fade-out',
      )}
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

type ModalProps = {
  label: string;
  className?: string;
  onClose: () => void;
  /** Only needed to close it from inside, with `closeOverlay(dialog)`. */
  dialog?: Props['dialog'];
  children: ReactNode;
};

/** A card in the middle of the page, with its own close button. */
export function Modal({ label, className, onClose, dialog: given, children }: ModalProps) {
  const own = useRef<HTMLDialogElement>(null);
  const dialog = given ?? own;
  const close = () => closeOverlay(dialog);
  return (
    <Overlay dialog={dialog} label={label} onClose={onClose}>
      <div
        className="flex h-full items-center justify-center p-[25px] max-[600px]:p-3"
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <section
          className={cn(
            ui.modal,
            'motion-safe:animate-fade-in motion-safe:in-data-closing:animate-fade-out',
            className,
          )}
        >
          <button type="button" className={ui.modalClose} aria-label="Close dialog" onClick={close}>
            <X size={21} />
          </button>
          {children}
        </section>
      </div>
    </Overlay>
  );
}
