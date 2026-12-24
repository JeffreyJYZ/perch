// Layout helpers for the embedded browser pane. The native surface needs a real, non-zero rect:
// measure only after the task that mounted the host has laid it out.

export const OPEN_FRAMES = 8;

export function boundsOf(surface) {
	const rect = surface.getBoundingClientRect?.() ?? { x: 0, y: 0, width: 0, height: 0 };
	return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

export function usable(bounds) {
	return bounds.width > 0 && bounds.height > 0;
}

/** crust refuses a zero dimension, so never measure in the task that inserted the host. */
export function nextFrame(win) {
	return new Promise((resolve) => {
		if (typeof win?.requestAnimationFrame === "function") win.requestAnimationFrame(resolve);
		else queueMicrotask(resolve); // a stub without rAF still yields the insertion task
	});
}
