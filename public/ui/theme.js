// The palette lives in `public/style.css` and nowhere else: one token table per theme, selected by
// `data-theme` on `documentElement`. This module only applies the theme name and the size scale, so a
// colour is never written twice and an inline style can never outrank the stylesheet.

/** The four language choices the settings pane offers. `auto` follows the browser each load. */
export const LOCALES = [
	{ value: "auto", label: "Auto" },
	{ value: "en", label: "English" },
	{ value: "zh", label: "中文" },
	{ value: "ar", label: "العربية" },
];
const RTL = /^(ar|ckb|dv|fa|he|ku|ps|sd|ug|ur|yi)(?:-|$)/i;

/** Apply a stored locale to the page. `auto` uses navigator.language, never a saved guess. */
export function setLocale(locale) {
	const root = document.documentElement;
	const chosen = LOCALES.some((entry) => entry.value === locale) ? locale : "auto";
	const value = chosen === "auto" ? (typeof navigator === "undefined" ? "en" : navigator.language) : chosen;
	root.lang = value;
	root.dir = RTL.test(value) ? "rtl" : "ltr";
}

/** Font size only; the colours are CSS. `apply` keeps the name and the signature the callers use. */
export const DEFAULT_FONT = 14;
export const FONT_MIN = 10;
export const FONT_MAX = 20;
let font = DEFAULT_FONT;

/** The line the store produces when it clamps; shown on the field instead of blocking the save. */
export function fontRefusal(raw) {
	if (raw === "") return "";
	const size = Number(raw);
	if (!Number.isFinite(size)) {
		return `Font size ${JSON.stringify(raw)} is not a number; using the default.`;
	}
	const drawn = Math.min(FONT_MAX, Math.max(FONT_MIN, size));
	if (drawn === size) return "";
	return `Font size ${size} outside ${FONT_MIN}–${FONT_MAX}; drawn at ${drawn}.`;
}

/** One number scales every font-size in the CSS. Empty means 14, i.e. scale 1. */
export function scaleOf(size) {
	font =
		typeof size === "number" && Number.isFinite(size)
			? Math.min(FONT_MAX, Math.max(FONT_MIN, size))
			: DEFAULT_FONT;
	return String(font / DEFAULT_FONT);
}

export function apply(theme, fontSize) {
	const root = document.documentElement;
	root.style.setProperty("--scale", scaleOf(fontSize));
	const wanted = theme === "light" ? "light" : "dark";
	// Only write when it differs: app.js also sets this, and setting it again
	// would re-fire the observer below forever.
	if (root.dataset.theme !== wanted) root.dataset.theme = wanted;
}

let mounted = false;
export function mount() {
	if (mounted || typeof document === "undefined" || typeof MutationObserver === "undefined") return;
	mounted = true;
	const root = document.documentElement;
	// The head's boot script (or the CSS default) already picked first paint. Never
	// overwrite it here; later settings reads apply the effective theme explicitly.
	if (!root.dataset.theme) root.dataset.theme = "dark";
	// app.js sets data-theme on boot and on save. The palette follows it here.
	new MutationObserver(() => apply(root.dataset.theme, font)).observe(root, {
		attributes: true,
		attributeFilter: ["data-theme"],
	});
	// Font size lives in settings; no component has to know it exists.
	if (typeof window !== "undefined" && window.crust) {
		void window.crust.ready
			.then(() => window.crust.invoke("settings.get"))
			.then((settings) => {
				if (!settings) return;
				apply(settings.theme, settings.fontSize);
				setLocale(settings.locale);
			})
			.catch(() => {});
	}
}

mount();
