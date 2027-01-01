'use client';
import { X } from 'lucide-react';
import { mobile as s } from './styles';

/** Close control for the phone search sheet. Hidden on desktop, where the header replica still closes search. */
export default function MobileSearchHead({ onClose }: { onClose: () => void }) {
  return (
    <div className={s.searchHead} data-phone-search-head="">
      <span className="text-[17px] font-semibold">Search</span>
      <button type="button" className={s.searchClose} aria-label="Close search" onClick={onClose}>
        <X size={20} strokeWidth={2.2} aria-hidden />
      </button>
    </div>
  );
}
