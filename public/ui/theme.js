// Themes are data, not a second stylesheet. Each theme is a table of custom
// properties written onto documentElement; no component asks which one is on.

export const THEMES = {
	dark: {
		"color-scheme": "dark",
		"--canvas": "#0d0d0e",
		"--surface": "#131315",
		"--line": "#26262a",
		"--line-strong": "#36363b",
		"--text": "#e8e6e3",
		"--muted": "#a5a19b",
		"--faint": "#706c67",
		"--accent": "#d99b55",
		"--link": "#8ab4f8",
	},
	light: {
		"color-scheme": "light",
		"--canvas": "#fcfbf8",
		"--surface": "#f1eee7",
		"--line": "#e6e1d7",
		"--line-strong": "#b0a89a",
		"--text": "#1e1c18",
		"--muted": "#574f44",
		"--faint": "#857c6e",
		"--accent": "#a4511e",
		"--link": "#17489a",
	},
};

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
	const tokens = theme === "light" ? THEMES.light : THEMES.dark;
	for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
	root.style.setProperty("--scale", scaleOf(fontSize));
	const wanted = tokens === THEMES.light ? "light" : "dark";
	// Only write when it differs: app.js also sets this, and setting it again
	// would re-fire the observer below forever.
	if (root.dataset.theme !== wanted) root.dataset.theme = wanted;
}

let mounted = false;
export function mount() {
	if (mounted || typeof document === "undefined" || typeof MutationObserver === "undefined") return;
	mounted = true;
	apply("dark");
	const root = document.documentElement;
	// app.js sets data-theme on boot and on save. The palette follows it here.
	new MutationObserver(() => apply(root.dataset.theme, font)).observe(root, {
		attributes: true,
		attributeFilter: ["data-theme"],
	});
	// Font size lives in settings; no component has to know it exists.
	if (typeof window !== "undefined" && window.crust) {
		void window.crust.ready
			.then(() => window.crust.invoke("app", "settings.get"))
			.then((settings) => {
				if (settings) apply(settings.theme, settings.fontSize);
			})
			.catch(() => {});
	}
}

mount();
