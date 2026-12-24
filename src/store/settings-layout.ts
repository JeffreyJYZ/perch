// Presentation settings persisted in settings.json: font size, transcript width,
// background and density. Every default stays out of the file, so an unrelated save
// of a legacy file is byte-identical. Kept apart from settings.ts so neither passes
// the 200-line cap.

import { fontSizeOf } from "./settings-fields.ts";

export type TimelineWidth = "narrow" | "standard" | "wide" | "custom";
export type Density = "comfortable" | "compact";
export type TimelineBackground = "canvas" | "raised";

export const TIMELINE_WIDTHS: readonly TimelineWidth[] = ["narrow", "standard", "wide", "custom"];
export const DENSITIES: readonly Density[] = ["comfortable", "compact"];
export const TIMELINE_BACKGROUNDS: readonly TimelineBackground[] = ["canvas", "raised"];
export const CUSTOM_WIDTH_MIN = 32;
export const CUSTOM_WIDTH_MAX = 72;

export interface LayoutPatch {
	/** Present means apply; empty or invalid clears back to the default. */
	fontSize?: unknown;
	/** Present means apply; an unknown value falls back to standard. */
	timelineWidth?: unknown;
	/** Present means apply; an unknown value falls back to comfortable. */
	density?: unknown;
	/** Present means apply; an unknown value falls back to canvas. */
	timelineBackground?: unknown;
	/** Present means apply; 32–72. An invalid value keeps the last good width. */
	customWidth?: unknown;
}

export interface LayoutSettings {
	/** Absent from the page view until set; 10–20 when present. */
	fontSize?: number;
	timelineWidth: TimelineWidth;
	density: Density;
	/** Absent from the file until raised; canvas is today's flat look. */
	timelineBackground: TimelineBackground;
	/** Absent until a valid custom width is saved; 32–72 rem. */
	customWidth?: number;
}

function widthOf(value: unknown): TimelineWidth {
	return TIMELINE_WIDTHS.includes(value as TimelineWidth) ? (value as TimelineWidth) : "standard";
}

function densityOf(value: unknown): Density {
	return DENSITIES.includes(value as Density) ? (value as Density) : "comfortable";
}

function backgroundOf(value: unknown): TimelineBackground {
	return value === "raised" ? "raised" : "canvas";
}

/** A number in 32–72, or undefined to keep the last good width. Invalid draws one note. */
export function customWidthOf(value: unknown, note: (text: string) => void): number | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	let size: number;
	if (typeof value === "number") size = value;
	else if (typeof value === "string" && value.trim() !== "") size = Number(value);
	else {
		note(`Custom width ${JSON.stringify(value)} is not a number; keeping the last good width.`);
		return undefined;
	}
	if (!Number.isFinite(size) || size < CUSTOM_WIDTH_MIN || size > CUSTOM_WIDTH_MAX) {
		note(`Custom width ${JSON.stringify(value)} outside 32–72; keeping the last good width.`);
		return undefined;
	}
	return size;
}

/** The page always sees effective values; the file keeps only non-default keys. */
export function readLayout(stored: object, note: (text: string) => void): LayoutSettings {
	const fontSize = fontSizeOf("fontSize" in stored ? stored.fontSize : undefined, note);
	const width = widthOf("timelineWidth" in stored ? stored.timelineWidth : undefined);
	const custom =
		width === "custom"
			? customWidthOf("customWidth" in stored ? stored.customWidth : undefined, note)
			: undefined;
	return {
		...(fontSize === undefined ? {} : { fontSize }),
		timelineWidth: width,
		density: densityOf("density" in stored ? stored.density : undefined),
		timelineBackground: backgroundOf("timelineBackground" in stored ? stored.timelineBackground : undefined),
		...(custom === undefined ? {} : { customWidth: custom }),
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
	const timelineBackground =
		"timelineBackground" in patch
			? backgroundOf(patch.timelineBackground)
			: current.timelineBackground;
	const parsed = "customWidth" in patch ? customWidthOf(patch.customWidth, note) : undefined;
	const customWidth = parsed === undefined ? current.customWidth : parsed;
	return {
		...(fontSize === undefined ? {} : { fontSize }),
		...(timelineWidth === "standard" ? {} : { timelineWidth }),
		...(density === "comfortable" ? {} : { density }),
		...(timelineBackground === "canvas" ? {} : { timelineBackground }),
		...(timelineWidth === "custom" && customWidth !== undefined ? { customWidth } : {}),
	};
}
