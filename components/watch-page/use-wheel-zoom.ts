import { useEffect, useRef, type RefObject } from 'react';

type Actions = {
  /** Zooms by this factor around a point of the chart: its prices, or else its dates. */
  pinch: (factor: number, x: number, y: number, prices: boolean) => void;
  /** Moves the dates by this many chart units; false when they all fit already. */
  pan: (by: number) => boolean;
};

/** Pinching and scrolling over a chart of this size, in the units of its viewBox. */
export function useWheelZoom(chart: RefObject<SVGSVGElement | null>, width: number, height: number, actions: Actions) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  useEffect(() => {
    const svg = chart.current;
    if (!svg) return;
    // Browsers report a trackpad pinch as a wheel turn with Ctrl held, so only the keyboard tells if Ctrl is really down.
    let held = false;
    const onKey = (e: KeyboardEvent) => {
      held = e.ctrlKey || e.metaKey;
    };
    const onBlur = () => {
      held = false;
    };
    const onWheel = (e: WheelEvent) => {
      const box = svg.getBoundingClientRect();
      if (!e.ctrlKey && !e.metaKey) {
        // Sideways only, and not while the page is being scrolled. Otherwise the browser would go back a page.
        const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.cancelable;
        if (sideways && latest.current.pan((e.deltaX / box.width) * width)) e.preventDefault();
        return;
      }
      e.preventDefault();
      latest.current.pinch(
        Math.exp(Math.max(-50, Math.min(50, e.deltaY)) / 100),
        ((e.clientX - box.left) / box.width) * width,
        ((e.clientY - box.top) / box.height) * height,
        held,
      );
    };
    addEventListener('keydown', onKey);
    addEventListener('keyup', onKey);
    addEventListener('blur', onBlur);
    // React listens to wheel events passively, which cannot stop the browser from zooming the whole page.
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', onBlur);
      svg.removeEventListener('wheel', onWheel);
    };
  }, [chart, width, height]);
}
