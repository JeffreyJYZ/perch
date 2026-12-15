/**
 * The one surface list this command shoots. A stale `screen` is checked against `src/screens.ts`
 * at run time and reads as `no-seam`; a native panel is recorded as `native-panel`, never faked.
 * `captureMs` is PERCH_CAPTURE_MS, except `ready` rows use the short READY_CAPTURE_MS: the
 * selector and a paint turn already gate the frame. Settings sections use their own table.
 */
import { SETTINGS_SECTIONS } from "./surfaces-sections.ts";
import { READY_CAPTURE_MS } from "./capture-budget.ts";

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
	/** 8s readiness override for a late state; dev-only URL the harness drives the dock to. */
	readyBudgetMs?: number;
	browserUrl?: string;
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
		captureMs: READY_CAPTURE_MS,
		ready: ".tr-item",
	},
	{
		name: "transcript-bottom",
		screen: "transcript-bottom",
		seed: "transcript",
		out: "transcript-transcript-bottom",
		captureMs: READY_CAPTURE_MS,
		ready: ".tr-item",
	},
	{ name: "home", screen: "home", out: "home", captureMs: 4000 },
	{ name: "settings", screen: "settings", out: "settings", captureMs: 2500 },
	{ name: "appearance", screen: "appearance", out: "appearance", captureMs: 2500 },
	{
		name: "extensions",
		screen: "extensions",
		out: "extensions",
		captureMs: READY_CAPTURE_MS,
		seedSkills: "capture",
		ready: "#section-skills .skills-row",
	},
	{ name: "about", screen: "about", out: "about", captureMs: 2500 },
	{ name: "timeline", screen: "timeline", out: "timeline", captureMs: 2500 },
	{
		name: "palette",
		screen: "palette",
		out: "palette",
		captureMs: READY_CAPTURE_MS,
		// drawRows paints rows or `.pick-none` for a no-match; neither exists before it draws.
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
		captureMs: READY_CAPTURE_MS,
		// The answer paints `.pick-model`, `.pick-empty` or `.pick-notice` (no key in the probe).
		ready: "#model-list .pick-model, #model-list .pick-empty, #model-list .pick-notice",
	},
	{
		name: "review",
		screen: "review",
		out: "review",
		captureMs: READY_CAPTURE_MS,
		seedReview: "diff",
		// An earlier frame omitted the close glyph when shot before the async diff drew.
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
		captureMs: READY_CAPTURE_MS,
		// drawDays paints a heading or `.digest-empty`, both only with the digest answer.
		ready: "#digest-dialog .digest-day, #digest-dialog .digest-empty",
	},
	{
		name: "snippets",
		screen: "snippets",
		out: "snippets",
		captureMs: READY_CAPTURE_MS,
		seedSnippets: "saved",
		// `draw()` runs only after snippets.list answers; it paints rows or `.snippets-empty`.
		ready: ".snippets-row, .snippets-empty",
	},
	{ name: "notes", screen: "notes", out: "notes", captureMs: 3500 },
	// quick-open opens with an empty query, so only its pre-paint hint exists; a selector
	// here would be invented.
	{ name: "quick-open", screen: "quick-open", out: "quick-open", captureMs: 3500 },
	{
		name: "pick",
		screen: "pick",
		out: "pick",
		captureMs: 4000,
		pickDir: true,
	},
	// Two native views the webview cannot see: browser-dock uses browser.capture, its chrome companion window.capture.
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
	{
		name: "browser-dock-error",
		screen: "browser",
		out: "browser-dock-error",
		captureMs: 32000, // a timeout budget, not a paint wait: after the pane's 30s give-up deadline
		browserUrl: "https://example.com/", // refused by the gateway, never painted by a seam
		ready: ".browser-error:not(:empty) + .browser-retry:not([hidden])",
		readyBudgetMs: 35000,
	},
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
