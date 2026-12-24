// Layout tokens. One writer for the document-wide CSS variables the transcript and
// composer columns read, plus the one class the raised transcript panel needs. A
// change is presentation only and applies before Save; persistence is the store's
// job. Defaults are written too, so an absent setting renders exactly the existing
// 48rem / 8px / 1.5 flat layout.

const WIDTHS = { narrow: "40rem", standard: "48rem", wide: "56rem" };
const DENSITIES = {
	comfortable: { gap: "8px", line: "1.5" },
	compact: { gap: "4px", line: "1.35" },
};
export const CUSTOM_MIN = 32;
export const CUSTOM_MAX = 72;
export const DEFAULT_CUSTOM_WIDTH = 48;

function widthValue(settings) {
	if (settings?.timelineWidth === "custom") {
		const raw = settings.customWidth;
		const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
		if (typeof value === "number" && Number.isFinite(value) && value >= CUSTOM_MIN && value <= CUSTOM_MAX) {
			return `${value}rem`;
		}
		return WIDTHS.standard;
	}
	return Object.hasOwn(WIDTHS, settings?.timelineWidth) ? WIDTHS[settings.timelineWidth] : WIDTHS.standard;
}

/** Effective tokens for a settings view. Unknown or absent values fall back to defaults. */
export function tokens(settings = {}) {
	const key = settings?.density;
	const density = Object.hasOwn(DENSITIES, key) ? DENSITIES[key] : DENSITIES.comfortable;
	return {
		"--transcript-width": widthValue(settings),
		"--density-gap": density.gap,
		"--density-line-height": density.line,
	};
}

export function isRaised(settings) {
	return settings?.timelineBackground === "raised";
}

/** Write the tokens on :root and toggle the panel class; return the tokens. */
export function apply(settings) {
	const vars = tokens(settings);
	const root = typeof document === "undefined" ? undefined : document.documentElement;
	const set = root?.style?.setProperty;
	if (typeof set === "function") {
		for (const [name, value] of Object.entries(vars)) set.call(root.style, name, value);
	}
	const transcript =
		typeof document === "undefined" ? undefined : document.getElementById?.("transcript");
	if (transcript?.classList) {
		if (isRaised(settings)) transcript.classList.add("transcript-panel");
		else transcript.classList.remove("transcript-panel");
	}
	return vars;
}

let mounted = false;
/** Boot apply: the same settings.get the theme reads, so a saved layout survives a reload. */
export function mount() {
	if (mounted || typeof window === "undefined" || !window.crust) return;
	mounted = true;
	void window.crust.ready
		.then(() => window.crust.invoke("settings.get"))
		.then((settings) => {
			if (settings) apply(settings);
		})
		.catch(() => {});
}

mount();
