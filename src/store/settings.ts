// settings.json holds exactly baseUrl, model and theme. The key never lands in
// the file or an event; `keyStored` is filled from the keychain on every read.

import { readFileSync } from "node:fs";
import type { Settings } from "../protocol.ts";
import { KEYCHAIN_ACCOUNT, KEYCHAIN_SERVICE, keychain, keyStored } from "./keychain.ts";
import { fileExists, settingsPath, writeJsonAtomic } from "./paths.ts";

type Stored = Pick<Settings, "baseUrl" | "model" | "theme">;

export const DEFAULT_SETTINGS: Stored = {
	baseUrl: "https://openrouter.ai/api/v1",
	model: "",
	theme: "dark",
};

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

export function read(): Settings {
	const stored = readStored();
	return {
		baseUrl: typeof stored.baseUrl === "string" ? stored.baseUrl : DEFAULT_SETTINGS.baseUrl,
		model: typeof stored.model === "string" ? stored.model : DEFAULT_SETTINGS.model,
		theme: stored.theme === "light" || stored.theme === "dark" ? stored.theme : DEFAULT_SETTINGS.theme,
		keyStored: keyStored(),
	};
}

export function save(patch: Partial<Settings> & { apiKey?: string }): Settings {
	const current = read();
	const next: Stored = {
		baseUrl: typeof patch.baseUrl === "string" ? patch.baseUrl : current.baseUrl,
		model: typeof patch.model === "string" ? patch.model : current.model,
		theme: patch.theme === "light" || patch.theme === "dark" ? patch.theme : current.theme,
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
