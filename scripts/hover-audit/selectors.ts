/**
 * What the hover audit treats as interactive. One list, used by the collector and by the report,
 * so an element cannot be counted by one and missed by the other.
 */
/** Elements whose own semantics deliver a pointer action, even with no `.tr-actions` holder. */
export const NATIVE_CLICK = "details, summary, button, a[href], input, select, textarea, [role='button']";

/** Rows the collector declares as clickable; their handlers are delegated, not `onclick`. */
export const ACTION_ROW = ".rail-tab, .tab, .session-row, .file-row, .model-row, .pick-row, .source-row, .project-row, .cmd-row, .settings-index-link";

/** Rows whose focus stop exists only to reach their actions, not to click the row itself. */
export const INERT_ROW = ".tr-item, .transcript";

export const FOCUSABLE = '[tabindex]:not([tabindex="-1"])';

export const INTERACTIVE = [
	"button",
	"a[href]",
	"input",
	"select",
	"textarea",
	'[role="button"]',
	'[role="tab"]',
	'[role="menuitem"]',
	'[role="option"]',
	'[tabindex]:not([tabindex="-1"])',
	".rail-tab",
	".tab",
	".session-row",
	".file-row",
	".model-row",
	".pick-row",
	".source-row",
	".project-row",
	".cmd-row",
	".settings-index-link",
].join(", ");

/** Rows and tabs are the shapes that must not grow a nested filled box on hover. */
export const ROWISH = [
	"li",
	"tr",
	'[role="option"]',
	'[role="menuitem"]',
	'[role="tab"]',
	".session-row",
	".tab",
	".file-row",
	".model-row",
	".pick-row",
	".source-row",
	".project-row",
	".cmd-row",
	".tr-item",
].join(", ");

/** The eight measured properties, plus background-image so a gradient can be caught. */
export const STYLE_PROPS = [
	"color",
	"background-color",
	"background-image",
	"border-color",
	"box-shadow",
	"transform",
	"opacity",
	"text-decoration",
	"cursor",
] as const;

/** The eight the brief names; background-image is internal to the forbidden check. */
export const REPORTED_PROPS = STYLE_PROPS.filter((prop) => prop !== "background-image");

/** Hover-revealed descendants: opacity, visibility, colour, fill, transform and display flips. */
export const SUB_PROPS = [
	"opacity",
	"visibility",
	"color",
	"background-color",
	"transform",
	"display",
	"background-image",
] as const;

/** A text field owes a focus-visible state, not a hover fill. */
export const FOCUS_PROPS = [
	"outline-style",
	"outline-width",
	"outline-color",
	"box-shadow",
	"border-color",
	"background-color",
] as const;

export const THEMES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];
