import { Minus, Plus } from 'lucide-react';
import { zoomControl as s } from './styles';

/** A minus and a plus around the name of what they zoom. */
export default function ZoomControl({
  label,
  onZoom,
  canZoomIn,
  canZoomOut,
}: {
  label: string;
  onZoom: (factor: number) => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
}) {
  return (
    <div role="group" aria-label={`Zoom ${label.toLowerCase()}`} className={s.bar}>
      <button
        className={s.button}
        aria-label={`Zoom in on ${label.toLowerCase()}`}
        disabled={!canZoomIn}
        onClick={() => onZoom(0.5)}
      >
        <Plus size={18} strokeWidth={2.2} />
      </button>
      <span className="text-[14px] font-medium">{label}</span>
      <button
        className={s.button}
        aria-label={`Zoom out on ${label.toLowerCase()}`}
        disabled={!canZoomOut}
        onClick={() => onZoom(2)}
      >
        <Minus size={18} strokeWidth={2.2} />
      </button>
    </div>
  );
}
