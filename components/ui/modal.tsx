'use client';
import { useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import Overlay, { closeOverlay } from './overlay';
import { cn, modal as s } from './styles';

type ModalProps = {
  label: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
};

/** A card in the middle of the page, with its own close button. */
export function Modal({ label, className, onClose, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => closeOverlay(dialog);
  return (
    <Overlay dialog={dialog} label={label} onClose={onClose}>
      <div className={s.room} onClick={(e) => e.target === e.currentTarget && close()}>
        <section data-modal-card="" className={cn(s.modal, s.fade, className)}>
          <button type="button" className={s.close} aria-label="Close dialog" onClick={close}>
            <X size={21} />
          </button>
          {children}
        </section>
      </div>
    </Overlay>
  );
}
