// Reduce motion is an explicit setting, never a guess at the OS preference. One attribute on
// <html> is the whole contract: the stylesheets decide what it means. Keep styling out of here
// so the palette and the opt-out rules stay in the stylesheets that own them.

export const MOTION_ATTRIBUTE = "data-motion";
export const REDUCE_VALUE = "reduce";

/** Absent or any non-boolean value means today's motion. Only the literal true opts out. */
export function reduceMotionOf(settings) {
	return settings?.reduceMotion === true;
}

/** Set or remove the single attribute the stylesheet reads. Removal restores today's motion. */
export function applyMotion(reduce) {
	const root = typeof document === "undefined" ? null : document?.documentElement;
	if (!root || typeof root.setAttribute !== "function") return;
	if (reduce === true) root.setAttribute(MOTION_ATTRIBUTE, REDUCE_VALUE);
	else root.removeAttribute?.(MOTION_ATTRIBUTE);
}

/** Apply on boot and whenever settings change. The caller owns the subscribe lifecycle. */
export function mountMotion(ctx) {
	applyMotion(reduceMotionOf(ctx?.state?.settings));
	if (typeof ctx?.subscribe !== "function") return () => {};
	return ctx.subscribe(() => applyMotion(reduceMotionOf(ctx.state?.settings)));
}
