/**
 * The one surface list this command shoots. Every `screen` is checked against the
 * worktree's `src/screens.ts` at run time, so a stale name reads as `no-seam` instead
 * of producing a mislabelled frame. A native panel is recorded as `native-panel`:
 * no webview frame exists, so none is fabricated. Every base surface is shot in both
 * themes; `captureMs` is PERCH_CAPTURE_MS, the dev seam's delay override (default 1500).
 * Settings sections live in their own table, derived from the pane's nav.
 */
import { SETTINGS_SECTIONS } from "./surfaces-sections.ts";

export type Theme = "light" | "dark";

export type Surface = {
	name: string;
	theme: Theme;
	/** PERCH_ACCENT for this frame; every shot uses the default green accent. */
	accent?: string;
	screen?: string;
	seed?: string;
	seedReview?: string;
	seedModels?: string;
	seedSettings?: string;
	seedSnippets?: string;
	seedNotes?: string;
	seedSkills?: string;
	out: string;
	captureMs: number;
	/** A known reason from the source, used when the screen has no parked action. */
	noSeam?: string;
	/** A native surface invisible to an offscreen webview capture: recorded, never faked. */
	nativePanel?: string;
	/** A native view that `screencapture -l <windowNumber>` photographs as a whole window. */
	nativeCapture?: "preview" | "browser";
	/** Declared reason a light/dark frame pair may be byte-identical. */
	themeInvariant?: string;
	/** The pick seam resolves PERCH_PICK_DIR to the capture worktree, never a native panel. */
	pickDir?: boolean;
	/** Page selector that must exist before the probe captures, for async-painted content. */
	ready?: string;
};

/** The matrix marker for a native surface no webview capture can see. */
export const NATIVE_PANEL = "native-panel:";

/** One row before the theme and file name are folded in. */
export type Base = Omit<Surface, "theme" | "out"> & { out: string };

const BASE: Base[] = [
	{
		name: "transcript",
		seed: "transcript",
		out: "transcript",
		captureMs: 3000,
		ready: ".tr-item",
	},
	{
		name: "transcript-bottom",
		screen: "transcript-bottom",
		seed: "transcript",
		out: "transcript-transcript-bottom",
		captureMs: 3000,
		ready: ".tr-item",
	},
	{ name: "home", screen: "home", out: "home", captureMs: 4000 },
	{ name: "settings", screen: "settings", out: "settings", captureMs: 2500 },
	{ name: "appearance", screen: "appearance", out: "appearance", captureMs: 2500 },
	{
		name: "extensions",
		screen: "extensions",
		out: "extensions",
		captureMs: 2500,
		seedSkills: "capture",
		ready: "#section-skills .skills-row",
	},
	{ name: "about", screen: "about", out: "about", captureMs: 2500 },
	{ name: "timeline", screen: "timeline", out: "timeline", captureMs: 2500 },
	{
		name: "palette",
		screen: "palette",
		out: "palette",
		captureMs: 2500,
		// Both marks are painted by drawRows on open: rows when entries exist, `.pick-none`
		// for a legitimate no-match state. Neither is present before the pane draws.
		ready: "#palette-list .pick-row, #palette-list .pick-none",
	},
	{
		name: "search-all",
		screen: "search-all",
		seed: "transcript",
		out: "search-all",
		captureMs: 3000,
	},
	{
		name: "model picker",
		screen: "model",
		out: "model-picker",
		captureMs: 3500,
		// `.pick-pending` paints while model.list is in flight. The answer then paints a
		// `.pick-model` row, `.pick-empty`, or `.pick-notice` when the provider key is
		// absent (as it is in the probe). All three land with the answer, none before it.
		ready: "#model-list .pick-model, #model-list .pick-empty, #model-list .pick-notice",
	},
	{
		name: "review",
		screen: "review",
		out: "review",
		captureMs: 2500,
		seedReview: "diff",
		// The diff row arrives on an async answer. An earlier frame omitted the close
		// button's 78-pixel `×` glyph because it was taken before the pane first drew.
		ready: "#review-pane .rp-file",
	},
	{ name: "terminal", screen: "terminal", out: "terminal", captureMs: 3000 },
	{
		name: "preview",
		screen: "preview",
		out: "preview",
		captureMs: 2500,
		nativePanel:
			"the preview panel is native, so it cannot be captured offscreen; no frame is fabricated",
	},
	{ name: "shortcuts", screen: "shortcuts", out: "shortcuts", captureMs: 2500 },
	{
		name: "digest",
		screen: "digest",
		seed: "transcript",
		out: "digest",
		captureMs: 3000,
		// drawDays paints a day heading for active days or `.digest-empty` for a quiet
		// week. Both are created with the digest answer, so neither is a pre-paint mark.
		ready: "#digest-dialog .digest-day, #digest-dialog .digest-empty",
	},
	{
		name: "snippets",
		screen: "snippets",
		out: "snippets",
		captureMs: 3500,
		seedSnippets: "saved",
		// `draw()` runs only after snippets.list answers; it paints rows or `.snippets-empty`.
		ready: ".snippets-row, .snippets-empty",
	},
	{ name: "notes", screen: "notes", out: "notes", captureMs: 3500 },
	// quick-open has no readiness selector: the seam opens the dialog with an empty query,
	// so no file row is ever drawn, and the dialog is mounted before the open command runs.
	// Its content is the pre-paint empty hint, not data, so a selector would be invented.
	{ name: "quick-open", screen: "quick-open", out: "quick-open", captureMs: 3500 },
	{
		name: "pick",
		screen: "pick",
		out: "pick",
		captureMs: 4000,
		pickDir: true,
	},
	// The two native views the webview snapshot cannot see. preview-panel is still a whole-window
	// screencapture; browser-dock captures the embedded page via browser.capture (page pixels) and
	// browser-dock-chrome captures the app's own webview via window.capture (chrome around the dock).
	{
		name: "preview-panel",
		nativeCapture: "preview",
		out: "preview-panel",
		captureMs: 2500,
		noSeam:
			"native preview never paints offscreen: in-page seam with the page's own credential, composited hold, whole-frame diff at 8/255 tried; 0 of 4,844,160 pixels changed",
	},
	{
		name: "browser-dock",
		nativeCapture: "browser",
		out: "browser-dock",
		captureMs: 2500,
		themeInvariant:
			"the frame captures the native page only, no app chrome is in shot, and github.com does not follow the app theme",
	},
	{ name: "browser-dock-chrome", screen: "browser", out: "browser-dock-chrome", captureMs: 2500 },
	{ name: "tabs", screen: "tabs", out: "tabs", captureMs: 3500 },
];

export const THEMES: Theme[] = ["dark", "light"];

/** Every row before themes: the app surfaces, then one per settings section. */
export const BASE_ROWS: Base[] = [...BASE, ...SETTINGS_SECTIONS];

/** One row per surface per theme; the theme and accent are the two dev env values. */
export const SURFACES: Surface[] = THEMES.flatMap((theme) =>
	BASE_ROWS.map((base) => ({
		...base,
		theme,
		accent: base.accent ?? "green",
		out: `${base.out}-${theme}-real.png`,
	})),
);

/** Frames in this group must never be byte-identical: each names a different surface. */
export const DISTINCT = BASE_ROWS.filter((surface) => !surface.nativePanel && !surface.themeInvariant).map(
	(surface) => surface.name,
);
