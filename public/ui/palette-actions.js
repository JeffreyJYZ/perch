// Palette rows: what each action is called, the one sentence under it, and the keymap
// action whose chord it shows. The chord is resolved when the row draws, so a rebind
// appears on the next open and no chord text is copied into this table.

import { nextProject } from "./cycle.js";
import { DEFAULT_CHORDS } from "./keymap-catalog.js";
import { formatChord } from "./keymap-glyphs.js";

function act(label, description, extra = {}) {
	return { label, description, ...extra };
}

export const ACTIONS = Object.freeze([
	act("New session", "Start a session in this project", { command: "session.new", chord: "newSession" }),
	act("Next project", "Jump to the next open project", { action: nextProject, chord: "nextProject" }),
	act("Move to background", "Keep the tab and hide its work", { command: "tab.background" }),
	act("Settings", "Open settings at the last section", { command: "settings.open", chord: "settings" }),
	act("Search", "Find text in this session", { command: "search.open", chord: "search" }),
	act("Search all sessions", "Search every session's messages", {
		action: (ctx) => ctx.sessionSearch?.open?.(),
	}),
	// Same native dialog the Files rail uses; palette mounts it and publishes on ctx.
	act("Go to file…", "Open a file by path", { action: (ctx) => ctx.fileQuickOpen?.open?.() }),
	// The same toggle the chord calls; app.js publishes it on ctx at mount time.
	act("Terminal", "Toggle the terminal dock", {
		action: (ctx) => ctx.terminal?.toggle?.(),
		chord: "toggleTerminal",
	}),
	// The View → Review pane row and this row park the same page action on the commander.
	act("Review pane", "Show this session's diff", { command: "review.toggle", chord: "toggleReview" }),
	act("Compact", "Fold the oldest exchanges", { command: "command.run", payload: { text: "/compact" } }),
	act("Undo", "Restore the last git snapshot", { command: "command.run", payload: { text: "/undo" } }),
	act("Diff", "Show the working tree diff", { command: "command.run", payload: { text: "/diff" } }),
	act("Toggle theme", "Switch between dark and light", { command: "theme.toggle" }),
	act("Reference session", "Insert an @session token", { insert: "reference" }),
	act("Model", "Choose the model and effort", { command: "model.pick" }),
	// Same command the mod+. chord calls; one settings view feeds the composer control.
	act("Cycle agent (Build / Plan)", "Switch between Build and Plan", {
		command: "mode.cycle",
		chord: "cycleMode",
	}),
	act("MCP servers", "Open the MCP server list", { command: "mcp.open" }),
	act("About", "Version, licence and credits", { command: "settings.open", payload: { section: "about" } }),
	act("Reload configuration", "Re-read settings and keys", { effect: "config.reload" }),
]);

/** The chord in force for a keymap action, as macOS keycaps: a saved rebind wins. */
export function chordFor(ctx, action) {
	if (!action) return "";
	const saved = ctx?.state?.get?.("settings")?.keybinds?.chords;
	const value = saved && Object.hasOwn(saved, action) ? saved[action] : DEFAULT_CHORDS[action];
	return formatChord(value);
}
