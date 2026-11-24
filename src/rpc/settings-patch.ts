// The page's settings.save args become the store patch here, so rpc.ts stays a command
// registry under its file cap. Presence rules are the contract: absent means leave the
// stored value alone, and defaults are dropped by the store, not by this builder.

import type { save } from "../store/settings.ts";

type Args = Record<string, unknown>;
export type SettingsPatch = Parameters<typeof save>[0];

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

export function settingsPatchOf(args: Args): SettingsPatch {
	const patch: SettingsPatch = { ...("defaultWorktree" in args ? { defaultWorktree: args.defaultWorktree } : {}) };
	for (const key of ["baseUrl", "model"] as const) {
		const value = text(args, key);
		if (value) patch[key] = value;
	}
	const theme = args.theme;
	if (theme === "dark" || theme === "light") patch.theme = theme;
	// Presence means apply; an unknown hue clears the key and restores the CSS default.
	if ("accent" in args) patch.accent = args.accent;
	// Present means apply ("" clears through the store); absent means leave it alone.
	if (typeof args.fontSize !== "undefined") patch.fontSize = args.fontSize;
	// Presence, not truthiness: Mono and off are defaults the store drops by key.
	if ("fontFamily" in args) patch.fontFamily = args.fontFamily;
	if ("spellcheck" in args) patch.spellcheck = args.spellcheck;
	// The pane's checkbox is a boolean; an absent field leaves the stored flag alone.
	if (typeof args.server === "boolean") patch.server = args.server;
	// A chord table is an object, so presence — not truthiness — is the signal.
	if ("keybinds" in args) patch.keybinds = args.keybinds;
	// The approvals block is an object; presence, not truthiness, means apply.
	if ("permissions" in args) patch.permissions = args.permissions;
	// Present means apply ("" clears through the store); absent leaves the saved endpoint alone.
	if ("searchEndpoint" in args) patch.searchEndpoint = args.searchEndpoint;
	if ("sessionView" in args) patch.sessionView = args.sessionView;
	for (const key of ["timelineWidth", "density"] as const) if (key in args) patch[key] = args[key];
	// The picker sends both lists explicitly; presence, not truthiness, means apply.
	if ("recentModels" in args) patch.recentModels = args.recentModels;
	if ("favoriteModels" in args) patch.favoriteModels = args.favoriteModels;
	// null means all models are enabled; an old file has no key and needs no write.
	if ("enabledModels" in args) patch.enabledModels = args.enabledModels;
	// Presence means apply; an unknown language returns to auto in the store.
	if ("locale" in args) patch.locale = args.locale;
	if ("soundOnDone" in args) patch.soundOnDone = args.soundOnDone;
	if ("soundOnFail" in args) patch.soundOnFail = args.soundOnFail;
	// The rail order and the motion flag ride the same Save; defaults drop in the store.
	if ("railTabs" in args) patch.railTabs = args.railTabs;
	if ("reduceMotion" in args) patch.reduceMotion = args.reduceMotion;
	// Strip is the default: presence carries it to the store, which drops the key.
	if ("tabStrip" in args) patch.tabStrip = args.tabStrip;
	// Absent leaves the stored key alone; "" clears it. Truthiness dropped Clear key.
	if (typeof args.apiKey === "string") patch.apiKey = args.apiKey;
	// Presence, not truthiness: an empty provider list must reach the store to be refused.
	if ("providers" in args) patch.providers = args.providers;
	if ("activeProvider" in args) patch.activeProvider = args.activeProvider;
	// Presence means apply; an unknown mode falls back to build, which drops the key.
	if ("mode" in args) patch.mode = args.mode;
	// Presence means apply; a value that is not low/medium/high clears the key.
	if ("variant" in args) patch.variant = args.variant;
	return patch;
}
