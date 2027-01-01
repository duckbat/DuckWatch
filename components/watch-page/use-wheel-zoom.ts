import { useEffect, useRef, type RefObject } from 'react';

type Actions = {
  /** Zooms by this factor around a point of the chart: its prices, or else its dates. */
  pinch: (factor: number, x: number, y: number, prices: boolean) => void;
  /** Moves the dates by this many chart units; false when they all fit already. */
  pan: (by: number) => boolean;
};

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** A pointer on the screen, in the units of the chart viewBox. Works when the chart is turned sideways. */
export function chartPoint(svg: SVGSVGElement, clientX: number, clientY: number, width: number, height: number) {
  const ctm = svg.getScreenCTM();
  if (ctm) {
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const local = point.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  }
  const box = svg.getBoundingClientRect();
  return { x: ((clientX - box.left) / box.width) * width, y: ((clientY - box.top) / box.height) * height };
}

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
      const at = chartPoint(svg, e.clientX, e.clientY, width, height);
      latest.current.pinch(Math.exp(Math.max(-50, Math.min(50, e.deltaY)) / 100), at.x, at.y, held);
    };
    const pointers = new Map<number, { x: number; y: number }>();
    let span = 0;
    const two = () => [...pointers.values()];
    const onPointerDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that is already gone cannot be captured.
      }
      if (pointers.size === 2) {
        const [a, b] = two();
        span = dist(a, b);
        svg.dataset.pinch = '1';
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size !== 2 || !span) return;
      e.preventDefault();
      const [a, b] = two();
      const next = dist(a, b);
      if (next < 8) return;
      const mid = chartPoint(svg, (a.x + b.x) / 2, (a.y + b.y) / 2, width, height);
      // Fingers moving apart enlarge the dates, the same way a map zooms in.
      latest.current.pinch(span / next, mid.x, mid.y, false);
      span = next;
    };
    const onPointerUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
      if (pointers.size < 2) {
        span = 0;
        delete svg.dataset.pinch;
      }
    };
    addEventListener('keydown', onKey);
    addEventListener('keyup', onKey);
    addEventListener('blur', onBlur);
    // React listens to wheel events passively, which cannot stop the browser from zooming the whole page.
    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('pointerdown', onPointerDown);
    svg.addEventListener('pointermove', onPointerMove, { passive: false });
    svg.addEventListener('pointerup', onPointerUp);
    svg.addEventListener('pointercancel', onPointerUp);
    svg.addEventListener('lostpointercapture', onPointerUp);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', onBlur);
      svg.removeEventListener('wheel', onWheel);
      svg.removeEventListener('pointerdown', onPointerDown);
      svg.removeEventListener('pointermove', onPointerMove);
      svg.removeEventListener('pointerup', onPointerUp);
      svg.removeEventListener('pointercancel', onPointerUp);
      svg.removeEventListener('lostpointercapture', onPointerUp);
    };
  }, [chart, width, height]);
}
