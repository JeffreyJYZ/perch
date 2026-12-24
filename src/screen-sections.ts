/**
 * Settings section seams: screen name → the value the pane's index resolves.
 * Most sections carry `id="section-<name>"`; a root with no id (Web search, MCP
 * servers) is reached by its painted nav label instead, which the index matches
 * case-insensitively. Kept out of `screens.ts` so the switch stays under the cap.
 */
export const SECTIONS: Record<string, string> = {
	provider: "provider",
	models: "models",
	worktrees: "worktrees",
	language: "locale",
	"tool-shell": "shell",
	notifications: "notifications",
	timeline: "timeline",
	appearance: "appearance",
	font: "font",
	"web-search": "Web search",
	"keyboard-shortcuts": "keybinds",
	"mcp-servers": "MCP servers",
	extensions: "skills",
	about: "about",
};
