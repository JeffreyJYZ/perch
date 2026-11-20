// settings.json holds exactly baseUrl, model, theme and (when set) fontSize. The key never lands in
// the file or an event; `keyStored` is filled from the keychain on every read.

import { readFileSync } from "node:fs";
import type { Settings } from "../protocol.ts";
import { KEYCHAIN_ACCOUNT, KEYCHAIN_SERVICE, keychain, keyStored } from "./keychain.ts";
import { fileExists, settingsPath, writeJsonAtomic } from "./paths.ts";

type Stored = Pick<Settings, "baseUrl" | "model" | "theme"> & { fontSize?: number };
/** The page sees fontSize only when it was set; absence means the CSS default of 14. */
export type SettingsWithFont = Settings & { fontSize?: number };

export const FONT_MIN = 10;
export const FONT_MAX = 20;

export const DEFAULT_SETTINGS: Stored = {
	baseUrl: "https://openrouter.ai/api/v1",
	model: "",
	theme: "dark",
};

export interface SavePatch {
	baseUrl?: string;
	model?: string;
	theme?: Settings["theme"];
	apiKey?: string;
	/** 10–20. Empty, null or absent clears it back to the default. */
	fontSize?: unknown;
}

let noteFn: (text: string) => void = (text) => console.warn(`  settings  ${text}`);
export function setSettingsNote(fn: (text: string) => void): void {
	noteFn = fn;
}

function readStored(): Partial<Stored> {
	const path = settingsPath();
	if (!fileExists(path)) return {};
	try {
		const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
		if (parsed !== null && typeof parsed === "object") return parsed as Partial<Stored>;
	} catch {
		// fall through to the one note below
	}
	noteFn("settings.json could not be read; defaults loaded");
	return {};
}

/** Default when empty, clamped with a note when out of range, never a failed save. */
function fontSizeOf(value: unknown): number | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	let size: number;
	if (typeof value === "number") size = value;
	else if (typeof value === "string" && value.trim() !== "") size = Number(value);
	else {
		noteFn(`Font size ${JSON.stringify(value)} is not a number; using the default.`);
		return undefined;
	}
	if (!Number.isFinite(size)) {
		noteFn(`Font size ${JSON.stringify(value)} is not a number; using the default.`);
		return undefined;
	}
	const drawn = Math.min(FONT_MAX, Math.max(FONT_MIN, size));
	if (drawn !== size) noteFn(`Font size ${size} outside ${FONT_MIN}–${FONT_MAX}; drawn at ${drawn}.`);
	return drawn;
}

export function read(): SettingsWithFont {
	const stored = readStored();
	const fontSize = fontSizeOf(stored.fontSize);
	return {
		baseUrl: typeof stored.baseUrl === "string" ? stored.baseUrl : DEFAULT_SETTINGS.baseUrl,
		model: typeof stored.model === "string" ? stored.model : DEFAULT_SETTINGS.model,
		theme: stored.theme === "light" || stored.theme === "dark" ? stored.theme : DEFAULT_SETTINGS.theme,
		keyStored: keyStored(),
		...(fontSize === undefined ? {} : { fontSize }),
	};
}

export function save(patch: SavePatch): SettingsWithFont {
	const current = read();
	const fontSize = "fontSize" in patch ? fontSizeOf(patch.fontSize) : current.fontSize;
	const next: Stored = {
		baseUrl: typeof patch.baseUrl === "string" ? patch.baseUrl : current.baseUrl,
		model: typeof patch.model === "string" ? patch.model : current.model,
		theme: patch.theme === "light" || patch.theme === "dark" ? patch.theme : current.theme,
		...(fontSize === undefined ? {} : { fontSize }),
	};
	writeJsonAtomic(settingsPath(), next);

	if (typeof patch.apiKey === "string") {
		try {
			if (patch.apiKey.length > 0) {
				keychain().set(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT, patch.apiKey);
			} else {
				keychain().delete(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
			}
		} catch {
			noteFn("the API key could not be stored in the keychain");
		}
	}
	return read();
}
