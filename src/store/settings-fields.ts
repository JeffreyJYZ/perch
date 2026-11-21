// Normalizers for the scalar fields settings.json stores. Kept apart from the
// store's read/save so neither has to carry every field's parse-and-refuse rule.

import { checkHttpUrl } from "../agent/tools/web/http.ts";
import type { SessionView } from "../protocol.ts";

export const FONT_MIN = 10;
export const FONT_MAX = 20;
export const SESSION_VIEWS: readonly SessionView[] = ["all", "recent", "unread"];
export const RECENT_MODELS_MAX = 3;

/** Never persist an unknown view: a hand-edited file returns to all. */
export function sessionViewOf(value: unknown): SessionView {
	return SESSION_VIEWS.includes(value as SessionView) ? (value as SessionView) : "all";
}

/** Refuse a bad value before anything is written; "" or absent clears the key. */
export function searchEndpointOf(value: unknown): string | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	if (typeof value !== "string" || !checkHttpUrl(value, "searchEndpoint").ok) {
		throw new Error("searchEndpoint must be an http(s) URL");
	}
	return value;
}

/** Default when empty, clamped with a note when out of range, never a failed save. */
export function fontSizeOf(value: unknown, note: (text: string) => void): number | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	let size: number;
	if (typeof value === "number") size = value;
	else if (typeof value === "string" && value.trim() !== "") size = Number(value);
	else {
		note(`Font size ${JSON.stringify(value)} is not a number; using the default.`);
		return undefined;
	}
	if (!Number.isFinite(size)) {
		note(`Font size ${JSON.stringify(value)} is not a number; using the default.`);
		return undefined;
	}
	const drawn = Math.min(FONT_MAX, Math.max(FONT_MIN, size));
	if (drawn !== size) note(`Font size ${size} outside ${FONT_MIN}–${FONT_MAX}; drawn at ${drawn}.`);
	return drawn;
}

/** Keep string ids, drop blanks and repeats. A limit caps the newest-first list. */
export function modelIds(value: unknown, limit?: number): string[] {
	if (!Array.isArray(value)) return [];
	const out: string[] = [];
	for (const item of value) {
		if (typeof item !== "string" || item === "" || out.includes(item)) continue;
		out.push(item);
		if (limit !== undefined && out.length >= limit) break;
	}
	return out;
}
