// Presentation settings persisted in settings.json: font size, transcript width and
// density. Every default stays out of the file, so an unrelated save of a legacy file
// is byte-identical. Kept apart from settings.ts so neither passes the 200-line cap.

import { fontSizeOf } from "./settings-fields.ts";

export type TimelineWidth = "narrow" | "standard" | "wide";
export type Density = "comfortable" | "compact";

export const TIMELINE_WIDTHS: readonly TimelineWidth[] = ["narrow", "standard", "wide"];
export const DENSITIES: readonly Density[] = ["comfortable", "compact"];

export interface LayoutPatch {
	/** Present means apply; empty or invalid clears back to the default. */
	fontSize?: unknown;
	/** Present means apply; an unknown value falls back to standard. */
	timelineWidth?: unknown;
	/** Present means apply; an unknown value falls back to comfortable. */
	density?: unknown;
}

export interface LayoutSettings {
	/** Absent from the page view until set; 10–20 when present. */
	fontSize?: number;
	timelineWidth: TimelineWidth;
	density: Density;
}

function widthOf(value: unknown): TimelineWidth {
	return TIMELINE_WIDTHS.includes(value as TimelineWidth) ? (value as TimelineWidth) : "standard";
}

function densityOf(value: unknown): Density {
	return DENSITIES.includes(value as Density) ? (value as Density) : "comfortable";
}

/** The page always sees effective values; the file keeps only non-default keys. */
export function readLayout(stored: object, note: (text: string) => void): LayoutSettings {
	const fontSize = fontSizeOf("fontSize" in stored ? stored.fontSize : undefined, note);
	return {
		...(fontSize === undefined ? {} : { fontSize }),
		timelineWidth: widthOf("timelineWidth" in stored ? stored.timelineWidth : undefined),
		density: densityOf("density" in stored ? stored.density : undefined),
	};
}

/** Presence means apply; absence carries the current values forward unchanged. */
export function patchLayout(
	patch: object,
	current: LayoutSettings,
	note: (text: string) => void,
): Partial<LayoutSettings> {
	const fontSize =
		"fontSize" in patch ? fontSizeOf(patch.fontSize, note) : current.fontSize;
	const timelineWidth =
		"timelineWidth" in patch ? widthOf(patch.timelineWidth) : current.timelineWidth;
	const density = "density" in patch ? densityOf(patch.density) : current.density;
	return {
		...(fontSize === undefined ? {} : { fontSize }),
		...(timelineWidth === "standard" ? {} : { timelineWidth }),
		...(density === "comfortable" ? {} : { density }),
	};
}
