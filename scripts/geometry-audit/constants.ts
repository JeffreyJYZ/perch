/** The measured rules' constants. Named once so a report never quotes a bare guess. */

/** `--p-type-*-size` in public/ui/tokens.css: micro, xs, sm, md, lg. */
export const TYPE_LADDER = [11, 12, 13, 14, 16];

/** `--p-space-*` in public/ui/tokens.css, plus zero. */
export const SPACE_TOKENS = [0, 4, 8, 12, 16, 20, 24, 32];

/** The token grid, the px tolerance for subpixel CSS, and the minimum hit target. */
/**
 * Explicit, named grid exceptions. 1px is `--p-hairline`; 2px is the accent rule
 * stroke; 3/5/6/10px are the documented text-row optical pads in home.css,
 * settings-pane.css, file-tree.css and transcript.css that keep 13px text on a
 * 4px baseline. Nothing else is exempt — the set is printed in every report.
 */
export const GRID_EXCEPTIONS: ReadonlyArray<{ value: number; token: string; why: string }> = [
	{ value: 1, token: "--p-hairline", why: "hairline border" },
	{ value: 2, token: "--p-accent-rule", why: "accent rule stroke" },
	{ value: 3, token: "--p-optical-pad-3", why: "13px text baseline optical pad" },
	{ value: 5, token: "--p-optical-pad-5", why: "13px text baseline optical pad" },
	{ value: 6, token: "--p-optical-pad-6", why: "13px text baseline optical pad" },
	{ value: 10, token: "--p-optical-pad-10", why: "13px text baseline optical pad" },
];

export const GRID_EDGE_TOL = 0.5;
export const GRID = 4;
/** Subpixel tolerance for a grid multiple; TOL is the looser cross-element tolerance. */
export const GRID_TOL = 0.1;
export const TOL = 1;
export const HIT = 28;

/** WCAG AA: 4.5:1 normal prose, 3:1 large (>=24px, or >=18.66px bold). */
export const AA = 4.5;
export const AA_LARGE = 3;
export const LARGE_PX = 24;
export const LARGE_BOLD_PX = 18.66;

/** Prose line-height floor and the distinct-size ceiling in the brief. */
export const PROSE_MIN = 1.3;
export const PROSE_CHARS = 40;
export const MAX_SIZES = 4;
