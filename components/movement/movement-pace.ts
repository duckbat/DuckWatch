import type { Settings } from './movement-works';

/** Slow enough to follow every beat with the eye. */
export const SLOW = 1 / 8;
/** How everything runs until the visitor changes it. */
export const RUNS: Settings = { playing: true, speed: SLOW, flow: false, wrist: false, night: false };
