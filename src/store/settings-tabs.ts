// Session tab layout mode persisted in settings.json. "strip" is today's full row and
// has no stored key at all. Kept apart from settings.ts so neither passes the 200-line
// cap; the page has its own internal normalizer in tabs-modes.js.

export const TAB_STRIPS = ["compact", "hidden"] as const;
export type TabStrip = (typeof TAB_STRIPS)[number];

export interface TabStripPatch {
	/** Present means apply; only compact and hidden are stored. */
	tabStrip?: unknown;
}

export interface TabStripSettings {
	/** Absent when the strip is showing; otherwise compact or hidden. */
	tabStrip?: TabStrip;
}

/** Only an explicit non-default mode is a value; anything else means strip. */
export function tabStripOf(value: unknown): TabStrip | undefined {
	return TAB_STRIPS.includes(value as TabStrip) ? (value as TabStrip) : undefined;
}

/** The file keeps only non-default modes. */
export function readTabStrip(stored: object): TabStripSettings {
	const mode = tabStripOf("tabStrip" in stored ? (stored as { tabStrip?: unknown }).tabStrip : undefined);
	return mode ? { tabStrip: mode } : {};
}

/** Presence applies the mode; an empty save is the strip control's explicit reset. */
export function patchTabStrip(patch: object, current: TabStripSettings): TabStripSettings {
	const mode = "tabStrip" in patch
		? tabStripOf((patch as { tabStrip?: unknown }).tabStrip)
		: undefined;
	if (mode) return { tabStrip: mode };
	// Every other save carries the mode forward, so a pane saving its own field cannot
	// silently change the layout. Only the strip control's empty patch clears the key.
	if (Object.keys(patch).length === 0) return {};
	return current.tabStrip ? { tabStrip: current.tabStrip } : {};
}
