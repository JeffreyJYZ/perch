/**
 * One row per settings section that had no frame. The list is not invented: the
 * pane's own nav (`public/ui/settings-index-sections.js`) walks the mounted form,
 * and `surfaces.test.ts` re-mounts it so a section added there fails the gate until
 * it gains a row here. Each `screen` is a seam in `src/screens.ts`; the seam parks
 * `settings.open` with the section id the index resolves.
 */
import type { Base } from "./surfaces.ts";
import { READY_CAPTURE_MS } from "./capture-budget.ts";

export const SETTINGS_SECTIONS: Base[] = [
	{
		name: "provider",
		screen: "provider",
		out: "provider",
		captureMs: 2500,
		seedSettings: "lists",
	},
	{
		name: "model",
		screen: "models",
		out: "model",
		captureMs: READY_CAPTURE_MS,
		seedModels: "catalogue",
		ready: "#section-models .model-enabled-row",
	},
	{
		name: "worktrees",
		screen: "worktrees",
		out: "worktrees",
		captureMs: READY_CAPTURE_MS,
		seed: "transcript",
		ready: "#section-worktrees .worktree-row",
	},
	{ name: "language", screen: "language", out: "language", captureMs: 2500 },
	{ name: "tool-shell", screen: "tool-shell", out: "tool-shell", captureMs: 2500 },
	{ name: "notifications", screen: "notifications", out: "notifications", captureMs: 2500 },
	{ name: "font", screen: "font", out: "font", captureMs: 2500 },
	{ name: "web-search", screen: "web-search", out: "web-search", captureMs: 2500 },
	{
		name: "keyboard-shortcuts",
		screen: "keyboard-shortcuts",
		out: "keyboard-shortcuts",
		captureMs: 2500,
	},
	{
		name: "mcp-servers",
		screen: "mcp-servers",
		out: "mcp-servers",
		captureMs: READY_CAPTURE_MS,
		seedSettings: "lists",
		// MCP servers has no `section-*` id (the index resolves its nav label), so the
		// row is scoped to the pane's own class. `.mcp-empty` is mounted before the seed,
		// so it cannot serve as a data-painted readiness mark.
		ready: ".mcp-pane .mcp-row",
	},
];
