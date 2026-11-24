// settings.json holds baseUrl, model, theme, (when set) fontSize, the keybind table and
// `server`. The key never lands in the file or an event; `keyStored` comes from the keychain.
// Chords are parsed and written by the one grammar in keymap.js, shared with the page.
// Field normalizers live in settings-fields.ts; this file owns read/save and persistence.

import { readFileSync } from "node:fs";
import { normalizeTable } from "../../public/ui/keymap-catalog.js";
import { resolveTable } from "../../public/ui/keymap.js";
import { type ApprovalPermissions, normalizePermissions } from "../agent/loop/approvals.ts";
import { modePatch, toolModeOf } from "../agent/tools/mode.ts";
import type { SessionView, Settings, ToolMode } from "../protocol.ts";
import { applyKey, copyLegacyKey, KEYCHAIN_ACCOUNT, keyStored } from "./keychain.ts";
import { fileExists, settingsPath, writeJsonAtomic } from "./paths.ts";
import { type Provider, type ProviderPatch, keyAccount, providerPlan, providersView } from "./settings-providers.ts";
import {
	enabledModelsOf, localeOf, modelIds, patchVariant, readVariant, RECENT_MODELS_MAX, searchEndpointOf,
	sessionViewOf, type KeybindsView, type Locale, type SavePatch, type VariantSettings,
} from "./settings-fields.ts";
import { patchShell, readShell, type ShellPatch, type ShellSettings } from "./settings-shell.ts";
import { patchSounds, readSounds, type SoundPatch, type SoundSettings } from "./settings-sound.ts";
import { patchDefaultWorktree, readDefaultWorktree, type DefaultWorktreePatch, type DefaultWorktreeSettings } from "./settings-default-worktree.ts";
import { type AccentPatch, type AccentSettings, patchAccent, readAccent } from "./settings-accent.ts";
import { type LayoutPatch, type LayoutSettings, patchLayout, readLayout } from "./settings-layout.ts";
import { type MotionSettings, type RailsPatch, type RailsSettings, patchMotion, patchRails, readMotion, readRails } from "./settings-rails.ts";
import { patchType, readType, type TypePatch, type TypeSettings } from "./settings-type.ts";
import { patchTabStrip, readTabStrip, type TabStripPatch, type TabStripSettings } from "./settings-tabs.ts";
// index.ts re-exports this module; keep the old import paths working after the split.
export { FONT_MAX, FONT_MIN, RECENT_MODELS_MAX, SESSION_VIEWS, modelIds, type KeybindsView, type Locale, type SavePatch } from "./settings-fields.ts";
export { DEFAULT_PROVIDER_NAME, keyAccount, providersView, type Provider, type ProviderPatch, type ProvidersView } from "./settings-providers.ts";

type Stored = Pick<Settings, "baseUrl" | "model" | "theme"> & Partial<LayoutSettings> & Partial<RailsSettings> & Partial<MotionSettings> & Partial<TypeSettings> & Partial<TabStripSettings> & Partial<VariantSettings> & Partial<AccentSettings> & {
	/** Present only once more than one provider exists; absent means the legacy single-provider file. */
	providers?: Provider[];
	activeProvider?: string;
	/** null is an explicit unbind; it keeps the action from falling back to its default. */
	keybinds?: Record<string, string | null>;
	server?: boolean;
	permissions?: ApprovalPermissions;
	/** Written only when non-empty; empty means the search tool uses its built-in endpoint. */
	searchEndpoint?: string;
	/** Written only when non-default; absent means the all view. */
	sessionView?: SessionView;
	/** Written only when plan; build is the default and has no stored key. */ mode?: ToolMode;
	/** Last three chosen model ids, newest first. Written only when non-empty. */
	recentModels?: string[];
	/** Starred model ids. Written only when non-empty. */
	favoriteModels?: string[];
	/** Which models the picker lists; absent means all, null means all explicitly. */
	enabledModels?: string[] | null;
	/** Language choice; absent means auto. */
	locale?: Locale;
	/** Written only when on; absent means the turn-end chime is off. */
	soundOnDone?: boolean;
	/** Written only when off; absent means failed turns sound. */
	soundOnFail?: boolean;
	/** Written only when off; absent means an arriving approval card sounds. */
	soundOnAsk?: boolean;
	/** Written only when not sh; absent means the agent's bash tool uses /bin/sh. */
	toolShell?: ShellSettings["toolShell"];
};
/** The page sees fontSize only when set; `server` and `permissions` are always present, off by default. Sounds keep their defaults: done off, failure and ask on. */
export type SettingsWithFont = Settings & SoundSettings & ShellSettings & DefaultWorktreeSettings & LayoutSettings & RailsSettings & MotionSettings & TypeSettings & TabStripSettings & AccentSettings & {
	fontSize?: number;
	/** The stored list, or one provider named Default for a legacy file. */
	providers: Provider[];
	activeProvider: string;
	/** True once a providers list exists; false for a legacy single-provider file. */
	hasList: boolean;
	keybinds: KeybindsView;
	server: boolean;
	permissions: ApprovalPermissions;
	/** Empty means "use the built-in default"; the search tool reads this on every call. */
	searchEndpoint: string;
	/** Newest first, capped at RECENT_MODELS_MAX. Empty means nothing chosen yet. */
	recentModels: string[];
	/** Starred model ids, in the order they were starred. */
	favoriteModels: string[];
	/** null means every model is enabled; an array narrows the picker to those ids. */
	enabledModels: string[] | null;
	/** The chosen language, auto when the file has none. */
	locale: Locale;
};

export const DEFAULT_SETTINGS: Stored = { baseUrl: "https://openrouter.ai/api/v1", model: "", theme: "dark" };

let noteFn: (text: string) => void = (text) => console.warn(`  settings  ${text}`);
export function setSettingsNote(fn: (text: string) => void): void { noteFn = fn; }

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

export function read(): SettingsWithFont {
	const stored = readStored();
	const table = resolveTable(normalizeTable(stored.keybinds));
	const permissions = normalizePermissions(stored.permissions);
	for (const note of permissions.notes) noteFn(note);
	const baseUrl = typeof stored.baseUrl === "string" ? stored.baseUrl : DEFAULT_SETTINGS.baseUrl;
	const view = providersView(stored.providers, stored.activeProvider, baseUrl);
	return {
		baseUrl,
		providers: view.providers,
		activeProvider: view.activeProvider,
		hasList: view.hasList,
		model: typeof stored.model === "string" ? stored.model : DEFAULT_SETTINGS.model,
		theme: stored.theme === "light" || stored.theme === "dark" ? stored.theme : DEFAULT_SETTINGS.theme,
		keyStored: keyStored(view.hasList ? keyAccount(view.activeProvider) : KEYCHAIN_ACCOUNT),
		searchEndpoint: typeof stored.searchEndpoint === "string" ? stored.searchEndpoint : "",
		server: stored.server === true,
		sessionView: sessionViewOf(stored.sessionView),
		mode: toolModeOf(stored.mode),
		recentModels: modelIds(stored.recentModels, RECENT_MODELS_MAX),
		favoriteModels: modelIds(stored.favoriteModels),
		enabledModels: enabledModelsOf(stored.enabledModels),
		locale: localeOf(stored.locale),
		...readSounds(stored), ...readShell(stored), ...readDefaultWorktree(stored), ...readLayout(stored, noteFn), ...readRails(stored), ...readMotion(stored), ...readType(stored), ...readTabStrip(stored), ...readVariant(stored), ...readAccent(stored),
		keybinds: { chords: table.chords, refusals: table.refusals },
		permissions: permissions.permissions,
	};
}

export function save(patch: SavePatch & ProviderPatch & SoundPatch & ShellPatch & DefaultWorktreePatch & LayoutPatch & RailsPatch & TypePatch & TabStripPatch & AccentPatch): SettingsWithFont {
	const current = read();
	const stored = readStored();
	const plan = providerPlan(patch, current.baseUrl, stored.providers, stored.activeProvider);
	const layout = patchLayout(patch, current, noteFn);
	const rails = patchRails(patch, current);
	const motion = patchMotion(patch, current);
	const tabs = patchTabStrip(patch, current);
	const server = "server" in patch ? patch.server === true : current.server;
	const searchEndpoint = "searchEndpoint" in patch ? searchEndpointOf(patch.searchEndpoint) : current.searchEndpoint || undefined;
	const sessionView = "sessionView" in patch ? sessionViewOf(patch.sessionView) : current.sessionView;
	// Both model lists are owned here: carry the stored value forward unless the patch replaces it.
	const recentModels = "recentModels" in patch ? modelIds(patch.recentModels, RECENT_MODELS_MAX) : modelIds(stored.recentModels, RECENT_MODELS_MAX);
	const favoriteModels = "favoriteModels" in patch ? modelIds(patch.favoriteModels) : modelIds(stored.favoriteModels);
	// null means all enabled: absent from the file today, so an old file stays byte-identical.
	const enabledModels = "enabledModels" in patch ? enabledModelsOf(patch.enabledModels) : enabledModelsOf(stored.enabledModels);
	const locale = "locale" in patch ? localeOf(patch.locale) : localeOf(stored.locale);
	const sounds = patchSounds(patch, current);
	const normalized = normalizePermissions("permissions" in patch ? patch.permissions : stored.permissions);
	for (const note of normalized.notes) noteFn(note);
	const permissions = normalized.permissions;
	// Default off with an empty list is today's behaviour: keep the file byte-identical.
	const plainPermissions = permissions.autoApprove === "off" && permissions.alwaysAllowed.length === 0;
	let keybinds = stored.keybinds;
	if ("keybinds" in patch) {
		// Keep what was typed: read() resolves it again so a refusal survives a reopen. A refused
		// entry is never applied; explicit null is an unbind, written back as null.
		const raw = patch.keybinds as Record<string, unknown>;
		const kept: Record<string, string | null> = {};
		for (const [action, chord] of Object.entries(raw ?? {})) {
			if (chord === null || typeof chord === "string") kept[action] = chord;
		}
		const table = resolveTable(normalizeTable(kept));
		for (const refusal of table.refusals) noteFn(refusal);
		keybinds = kept;
	}
	const next: Stored = {
		baseUrl: plan.baseUrl,
		model: typeof patch.model === "string" ? patch.model : current.model,
		theme: patch.theme === "light" || patch.theme === "dark" ? patch.theme : current.theme,
		...(plan.listExists ? { providers: plan.providers, activeProvider: plan.activeProvider } : {}),
		...(server ? { server } : {}),
		...(searchEndpoint ? { searchEndpoint } : {}),
		...(sessionView === "all" ? {} : { sessionView }),
		...modePatch(patch, current.mode),
		...(recentModels.length ? { recentModels } : {}),
		...(favoriteModels.length ? { favoriteModels } : {}),
		...(enabledModels === null ? {} : { enabledModels }),
		...(locale === "auto" ? {} : { locale }),
		...sounds.stored, ...patchShell(patch, current), ...patchDefaultWorktree(patch, current), ...layout, ...rails, ...motion, ...patchType(patch, current), ...tabs, ...patchVariant(patch, current.variant), ...patchAccent(patch, current),
		...(keybinds && Object.keys(keybinds).length > 0 ? { keybinds } : {}),
		...(plainPermissions ? {} : { permissions }),
	};
	writeJsonAtomic(settingsPath(), next);
	applyKey(patch, plan.account, noteFn);
	copyLegacyKey(plan.migrateTo, noteFn);
	return read();
}
