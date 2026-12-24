/**
 * Delay for a surface whose frame is gated by a declared `ready` selector. The
 * selector plus one paint turn is the real guarantee, so wall-clock time no
 * longer has to stand in for it. Surfaces without `ready` keep their own delay,
 * and the browser-dock failure row keeps its timeout budget.
 */
export const READY_CAPTURE_MS = 500;
