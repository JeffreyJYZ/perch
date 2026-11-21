// settings.json holds baseUrl, model, theme, (when set) fontSize, the keybind table and
// `server`. The key never lands in the file or an event; `keyStored` comes from the keychain.
// Chords are parsed and written by the one grammar in keymap.js, shared with the page.

import { readFileSync } from "node:fs";
import { resolveTable } from "../../public/ui/keymap.js";
import { type ApprovalPermissions, normalizePermissions } from "../agent/loop/approvals.ts";
import { checkHttpUrl } from "../agent/tools/web/http.ts";
import type { SessionView, Settings } from "../protocol.ts";
import { KEYCHAIN_ACCOUNT, KEYCHAIN_SERVICE, keychain, keyStored } from "./keychain.ts";
import { fileExists, settingsPath, writeJsonAtomic } from "./paths.ts";

export interface KeybindsView {
	/** The chord each action answers to after saved bindings are applied. */
	chords: Record<string, string>;
	/** Why a saved chord could not be used, in words naming both actions on a conflict. */
	refusals: string[];
}

type Stored = Pick<Settings, "baseUrl" | "model" | "theme"> & {
	fontSize?: number;
	keybinds?: Record<string, string>;
	server?: boolean;
	permissions?: ApprovalPermissions;
	/** Written only when non-empty; empty means the search tool uses its built-in endpoint. */
	searchEndpoint?: string;
	/** Written only when non-default; absent means the all view. */
	sessionView?: SessionView;
};
/** The page sees fontSize only when set; `server` and `permissions` are always present, off by default. */
export type SettingsWithFont = Settings & {
	fontSize?: number;
	keybinds: KeybindsView;
	server: boolean;
	permissions: ApprovalPermissions;
	/** Empty means "use the built-in default"; the search tool reads this on every call. */
	searchEndpoint: string;
};

export const FONT_MIN = 10;
export const FONT_MAX = 20;
export const SESSION_VIEWS: readonly SessionView[] = ["all", "recent", "unread"];

/** Never persist an unknown view: a hand-edited file returns to all. */
function sessionViewOf(value: unknown): SessionView {
	return SESSION_VIEWS.includes(value as SessionView) ? (value as SessionView) : "all";
}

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

/** The search endpoint from disk on every call; empty means "use the built-in default". */
export function savedSearchEndpoint(): string {
	const value = readStored().searchEndpoint;
	return typeof value === "string" ? value : "";
}

/** Refuse a bad value before anything is written; "" or absent clears the key. */
function searchEndpointOf(value: unknown): string | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	if (typeof value !== "string" || !checkHttpUrl(value, "searchEndpoint").ok) {
		throw new Error("searchEndpoint must be an http(s) URL");
	}
	return value;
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
	const table = resolveTable(stored.keybinds);
	const permissions = normalizePermissions(stored.permissions);
	for (const note of permissions.notes) noteFn(note);
	return {
		baseUrl: typeof stored.baseUrl === "string" ? stored.baseUrl : DEFAULT_SETTINGS.baseUrl,
		model: typeof stored.model === "string" ? stored.model : DEFAULT_SETTINGS.model,
		theme: stored.theme === "light" || stored.theme === "dark" ? stored.theme : DEFAULT_SETTINGS.theme,
		keyStored: keyStored(),
		searchEndpoint: typeof stored.searchEndpoint === "string" ? stored.searchEndpoint : "",
		server: stored.server === true,
		sessionView: sessionViewOf(stored.sessionView),
		...(fontSize === undefined ? {} : { fontSize }),
		keybinds: { chords: table.chords, refusals: table.refusals },
		permissions: permissions.permissions,
	};
}

export function save(patch: SavePatch): SettingsWithFont {
	const current = read();
	const stored = readStored();
	const fontSize = "fontSize" in patch ? fontSizeOf(patch.fontSize) : current.fontSize;
	const server = "server" in patch ? patch.server === true : current.server;
	const searchEndpoint =
		"searchEndpoint" in patch ? searchEndpointOf(patch.searchEndpoint) : current.searchEndpoint || undefined;
	const sessionView = "sessionView" in patch ? sessionViewOf(patch.sessionView) : current.sessionView;
	const normalized = normalizePermissions(
		"permissions" in patch ? patch.permissions : stored.permissions,
	);
	for (const note of normalized.notes) noteFn(note);
	const permissions = normalized.permissions;
	// Default off with an empty list is today's behaviour: keep the file byte-identical.
	const plainPermissions = permissions.autoApprove === "off" && permissions.alwaysAllowed.length === 0;
	let keybinds = stored.keybinds;
	if ("keybinds" in patch) {
		// Keep what was typed: read() resolves it again so a refusal survives a reopen. A refused
		// entry is never applied — resolveTable leaves that action on its default.
		const raw = patch.keybinds as Record<string, unknown>;
		const kept: Record<string, string> = {};
		for (const [action, chord] of Object.entries(raw ?? {})) {
			if (typeof chord === "string") kept[action] = chord;
		}
		const table = resolveTable(kept);
		for (const refusal of table.refusals) noteFn(refusal);
		keybinds = kept;
	}
	const next: Stored = {
		baseUrl: typeof patch.baseUrl === "string" ? patch.baseUrl : current.baseUrl,
		model: typeof patch.model === "string" ? patch.model : current.model,
		theme: patch.theme === "light" || patch.theme === "dark" ? patch.theme : current.theme,
		...(server ? { server } : {}),
		...(searchEndpoint ? { searchEndpoint } : {}),
		...(sessionView === "all" ? {} : { sessionView }),
		...(fontSize === undefined ? {} : { fontSize }),
		...(keybinds && Object.keys(keybinds).length > 0 ? { keybinds } : {}),
		...(plainPermissions ? {} : { permissions }),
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
