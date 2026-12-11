/** Working-tree files overlaid on the detached capture worktree, including uncommitted seams. */
export const SEAM_FILES = [
	"main.ts",
	"crust.config.ts",
	// The probe config imports this instead of crust.config.ts, so the worktree must carry it too.
	"crust.base.config.ts",
	// The probe config carries `testing.activation: "none"` and `testing.space: "own"`. Without
	// it the worktree boots HEAD's config, so a probe launched on the owner's Space measures a
	// covered window and every row reads zero elements.
	"crust.probe.config.ts",
	// The screen→action seam itself. Without these two the worktree boots HEAD's
	// mapping, so a section added here silently parks nothing and reads as `no-seam`
	// while the run stays green.
	"src/screens.ts",
	"src/screen-sections.ts",
	// The dump collector carries the style keys every rule reads. Without it the
	// worktree measures HEAD's older key set, so a new rule reads `undefined` and
	// reports zero — a silent pass that looks exactly like a clean surface.
	"public/ui/geometry-dump.js",
	"public/ui/geometry-action.js",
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
	// The working-tree app.js imports this new module; without it the page dies
	// "Importing a module script failed" and every surface reads as a page error.
	"public/ui/app-boot-data.js",
	"public/ui/capture-action.js",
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
