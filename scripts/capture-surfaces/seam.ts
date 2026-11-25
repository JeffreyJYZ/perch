/** Working-tree files overlaid on the detached capture worktree, including uncommitted seams. */
export const SEAM_FILES = [
	"main.ts",
	"crust.config.ts",
	"public/index.html",
	"public/theme-boot.js",
	"public/style.css",
	"public/ui/theme.js",
	"public/ui/tokens.css",
	// Wave 101 accent presets, picker and the two backend reads that re-apply them.
	"public/ui/settings-appearance.js",
	"public/ui/settings-appearance-accent.js",
	"public/ui/settings-appearance.css",
	// Wave 108: the swallowed boot error is now logged, so a probe can read it.
	"public/ui/app.js",
	"public/ui/page-error-report.js",
	"public/ui/overlay.js",
	"src/accent-effective.ts",
	"src/accent-seam.ts",
	"src/protocol.ts",
	"src/rpc/settings-patch.ts",
	"src/store/mcp-servers.ts",
	"src/store/settings-accent.ts",
	"src/store/settings.ts",
	"src/ui-state.ts",
	// Sibling-owned sheets already carry the light dialog ramp; frame them as-is.
	"public/ui/tokens-extra.css",
	"public/ui/shortcuts-dialog.css",
	"src/store/mcp-servers.ts",
	"src/theme-boot-install.ts",
	"src/theme-effective.ts",
	"src/theme-seam.ts",
	"src/ui-state.ts",
];
