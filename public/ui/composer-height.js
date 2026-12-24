// The composer's own height logic. CSS floors the empty field at 44px and caps it
// at 160px; the inline height set here stays inside the same bounds on every input,
// clear and state change. `scale` is the --scale custom property written by theme.js.

const EMPTY_PX = 44;
const MAX_PX = 160;

export const COMPOSER_EMPTY_PX = EMPTY_PX;
export const COMPOSER_MAX_PX = MAX_PX;

/** Rendered height for a measured scrollHeight, clamped to the CSS floor and ceiling. */
export function growHeight(scrollHeight, scale = 1) {
	const floor = EMPTY_PX * scale;
	const ceiling = MAX_PX * scale;
	return Math.max(floor, Math.min(scrollHeight, ceiling));
}

function readScale() {
	const declared = globalThis.document?.documentElement?.style?.getPropertyValue?.("--scale");
	const value = Number.parseFloat(declared);
	return Number.isFinite(value) && value > 0 ? value : 1;
}

/** Auto-grow the real textarea: release the old height, measure, then clamp. */
export function grow(ta) {
	ta.style.height = "auto";
	ta.style.height = `${growHeight(ta.scrollHeight, readScale())}px`;
}
