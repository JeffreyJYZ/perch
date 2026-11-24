/**
 * The one surface list this command shoots. Every `screen` is checked against the
 * worktree's `src/screens.ts` at run time, so a stale name reads as `no-seam` instead
 * of producing a mislabelled frame. `captureMs` is PERCH_CAPTURE_MS, the dev seam's
 * delay override; these values match the earlier ad-hoc probe scripts (seam default 1500).
 */
export type Surface = {
	name: string;
	screen?: string;
	seed?: string;
	out: string;
	captureMs: number;
	/** Welcome state is real even though `screenActions("home")` parks nothing. */
	welcome?: boolean;
	/** A known reason from the source, used when the screen has no parked action. */
	noSeam?: string;
};

export const SURFACES: Surface[] = [
	{
		name: "transcript",
		seed: "transcript",
		out: "transcript-real.png",
		captureMs: 3000,
	},
	{
		name: "transcript-bottom",
		screen: "transcript-bottom",
		seed: "transcript",
		out: "transcript-transcript-bottom-real.png",
		captureMs: 3000,
	},
	{
		name: "home",
		screen: "home",
		out: "home-real.png",
		captureMs: 4000,
		welcome: true,
	},
	{
		name: "settings",
		screen: "settings",
		out: "settings-real.png",
		captureMs: 2500,
	},
	{
		name: "palette",
		screen: "palette",
		out: "palette-real.png",
		captureMs: 2500,
	},
	{
		name: "model picker",
		screen: "model",
		out: "model-picker-real.png",
		captureMs: 3500,
	},
	{
		name: "review",
		screen: "review",
		out: "review-real.png",
		captureMs: 2500,
	},
	{
		name: "terminal",
		screen: "terminal",
		out: "terminal-real.png",
		captureMs: 3000,
	},
	{
		name: "preview",
		screen: "preview",
		out: "preview-real.png",
		captureMs: 2500,
		noSeam: "no screenActions('preview'); native panel is absent from window.capture",
	},
	{
		name: "shortcuts",
		screen: "shortcuts",
		out: "shortcuts-real.png",
		captureMs: 2500,
	},
];

/** Frames in this group must never be byte-identical: each names a different surface. */
export const DISTINCT = SURFACES.filter((surface) => surface.out !== "preview-real.png").map(
	(surface) => surface.name,
);
