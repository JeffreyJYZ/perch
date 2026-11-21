// Layout tokens. One writer for the document-wide CSS variables the transcript and
// composer columns read. A change is presentation only and applies before Save;
// persistence is the store's job. Defaults are written too, so an absent setting
// renders exactly the existing 48rem / 8px / 1.5 layout.

const WIDTHS = { narrow: "40rem", standard: "48rem", wide: "56rem" };
const DENSITIES = {
	comfortable: { gap: "8px", line: "1.5" },
	compact: { gap: "4px", line: "1.35" },
};

/** Effective tokens for a settings view. Unknown or absent values fall back to defaults. */
export function tokens(settings = {}) {
	const width = settings?.timelineWidth;
	const key = settings?.density;
	const density = Object.hasOwn(DENSITIES, key) ? DENSITIES[key] : DENSITIES.comfortable;
	return {
		"--transcript-width": Object.hasOwn(WIDTHS, width) ? WIDTHS[width] : WIDTHS.standard,
		"--density-gap": density.gap,
		"--density-line-height": density.line,
	};
}

/** Write the tokens on :root and return them. A DOM-less unit test still gets the values. */
export function apply(settings) {
	const vars = tokens(settings);
	const root = typeof document === "undefined" ? undefined : document.documentElement;
	const set = root?.style?.setProperty;
	if (typeof set === "function") {
		for (const [name, value] of Object.entries(vars)) set.call(root.style, name, value);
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
