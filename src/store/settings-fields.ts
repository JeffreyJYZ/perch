// Normalizers for the scalar fields settings.json stores. Kept apart from the
// store's read/save so neither has to carry every field's parse-and-refuse rule.

import { checkHttpUrl } from "../agent/tools/web/http.ts";
import type { ModelVariant, Settings, SessionView } from "../protocol.ts";

/** The chord each action answers to and the reasons refused bindings keep their default. */
export interface KeybindsView {
	chords: Record<string, string>;
	refusals: string[];
}

/** Language choice. `auto` follows navigator.language on every load. */
export type Locale = "auto" | "en" | "zh" | "ar";
export const LOCALES: readonly Locale[] = ["auto", "en", "zh", "ar"];

/** A hand-edited language falls back to auto rather than breaking the page. */
export function localeOf(value: unknown): Locale {
	return LOCALES.includes(value as Locale) ? (value as Locale) : "auto";
}

/** null is "all enabled": an older settings file has no key and shows every model. */
export function enabledModelsOf(value: unknown): string[] | null {
	if (value === null || value === undefined || !Array.isArray(value)) return null;
	const out: string[] = [];
	for (const item of value) {
		if (typeof item !== "string" || item === "" || out.includes(item)) continue;
		out.push(item);
	}
	return out;
}

export const FONT_MIN = 10;
export const FONT_MAX = 20;
export const SESSION_VIEWS: readonly SessionView[] = ["all", "recent", "unread"];
export const RECENT_MODELS_MAX = 3;

/** The three efforts the variant row offers. */
export const MODEL_VARIANTS: readonly ModelVariant[] = ["low", "medium", "high"];

/** A hand-edited effort falls back to none: absent is today's request body. */
export function variantOf(value: unknown): ModelVariant | undefined {
	return MODEL_VARIANTS.includes(value as ModelVariant) ? (value as ModelVariant) : undefined;
}

export interface VariantSettings {
	/** Written only when chosen; absent means the provider's own default. */
	variant?: ModelVariant;
}

/** The file keeps only a chosen variant; anything else removes the key. */
export function readVariant(stored: object): VariantSettings {
	const value = "variant" in stored ? (stored as { variant?: unknown }).variant : undefined;
	const variant = variantOf(value);
	return variant ? { variant } : {};
}

/** Presence applies; a value that is not a variant clears the key. Other saves carry it forward. */
export function patchVariant(patch: object, current: ModelVariant | undefined): VariantSettings {
	const variant = "variant" in patch ? variantOf((patch as { variant?: unknown }).variant) : current;
	return variant ? { variant } : {};
}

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

/** A save patch. Present means apply; absent leaves the stored value untouched. */
export interface SavePatch {
	baseUrl?: string;
	model?: string;
	theme?: Settings["theme"];
	apiKey?: string;
	/** 10–20. Empty, null or absent clears it back to the default. */
	fontSize?: unknown;
	/** Chord table. Present means apply; refused entries keep their defaults. */
	keybinds?: unknown;
	/** Present means set the flag; absent leaves the stored value alone. */
	server?: unknown;
	/** Present means apply; a bad mode falls back to off with a note. */
	permissions?: unknown;
	/** Present means apply; "" clears. A non-empty value must be an http(s) URL. */
	searchEndpoint?: unknown;
	/** Present means apply; an unknown value falls back to the all view. */
	sessionView?: unknown;
	/** Present means apply; non-string entries and repeats are dropped, capped at three. */
	recentModels?: unknown;
	/** Present means apply; non-string entries and repeats are dropped. */
	favoriteModels?: unknown;
	/** Present means apply; null means all enabled and removes the key. */
	enabledModels?: unknown;
	/** Present means apply; an unknown language falls back to auto and removes the key. */
	locale?: unknown;
	/** Present means apply; build is the default, plan is the only stored mode. */
	mode?: unknown;
	/** Present means apply; a value that is not low/medium/high clears the key. */
	variant?: unknown;
}
