/**
 * Central motion configuration for MNTA.
 * Adjust SPEED_SCALE (e.g. 0.8 for faster, 1.2 for slower) or individual
 * durations and cubic-bezier curves in one place.
 */

export const SPEED_SCALE = 1;

export const EASINGS = {
  /** Editorial reveal & curtain wipe */
  expoOut: [0.16, 1, 0.3, 1] as const,
  /** Sharp symmetrical wipe (preloader, nav underlines, lines) */
  sharpInOut: [0.76, 0, 0.24, 1] as const,
  /** Subtle hover / micro-interaction */
  microOut: [0.22, 1, 0.36, 1] as const,
};

export const DURATIONS = {
  micro: 0.18 * SPEED_SCALE,
  hover: 0.24 * SPEED_SCALE,
  reveal: 0.75 * SPEED_SCALE,
  slowReveal: 1.0 * SPEED_SCALE,
  preloaderHold: 0.55 * SPEED_SCALE,
  preloaderExit: 0.55 * SPEED_SCALE,
};

export const STAGGERS = {
  line: 0.08 * SPEED_SCALE,
  navItem: 0.05 * SPEED_SCALE,
  column: 0.1 * SPEED_SCALE,
  gridRow: 0.06 * SPEED_SCALE,
};

export const VIEWPORT = {
  once: true,
  amount: 0.18,
} as const;
