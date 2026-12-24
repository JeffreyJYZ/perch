// Rail tab persistence. The order rules live in the page module so the rail and
// the store cannot drift; this file only reads and patches the one JSON key.
// Absent or default means ["sessions","files","sources"]; a hidden tab is absent.

import { isDefaultRailTabs, normalizeRailTabs } from "../../public/ui/sidebar-tabs.js";

export interface RailsSettings {
	/** An order of the three rail ids; Sessions is always present. */
	railTabs: string[];
}

export interface RailsPatch {
	/** Present means apply. Unknown ids drop, duplicates drop, Sessions is anchored. */
	railTabs?: unknown;
	/** Present means apply; only true is written, absent means off. */
	reduceMotion?: unknown;
}

export interface MotionSettings {
	/** Off unless the key is explicitly true. */
	reduceMotion: boolean;
}

/** The page always sees an effective order; the file keeps only a non-default one. */
export function readRails(stored: object): RailsSettings {
	return { railTabs: normalizeRailTabs("railTabs" in stored ? stored.railTabs : undefined) };
}

/** Absence carries the current order forward; a default order writes no key. */
export function patchRails(patch: object, current: RailsSettings): Partial<RailsSettings> {
	const order = normalizeRailTabs("railTabs" in patch ? patch.railTabs : current.railTabs);
	return isDefaultRailTabs(order) ? {} : { railTabs: order };
}

/** The page sees a boolean; the file keeps only an explicit true. */
export function readMotion(stored: object): MotionSettings {
	return { reduceMotion: "reduceMotion" in stored && stored.reduceMotion === true };
}

/** Absence carries the current flag forward; off writes no key. */
export function patchMotion(patch: object, current: MotionSettings): Partial<MotionSettings> {
	const on = "reduceMotion" in patch ? patch.reduceMotion === true : current.reduceMotion;
	return on ? { reduceMotion: true } : {};
}
