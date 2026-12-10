import { homedir } from "node:os";
import type { CrustConfig } from "crust";
import { WINDOW_DEFAULT, WINDOW_MIN } from "./src/window-size.ts";

// The local type shim predates `fs` and `pty.envPassthrough`; keep the config honest at runtime,
// where crust validates both itself. homedir() is absolute on every host, never the root the brief
// forbids.
type Config = CrustConfig & {
	fs?: { scope: string[] };
	pty?: { shell?: string; envPassthrough?: string[] };
};

export default {
	app: { id: "app.crust.perch-crust", name: "perch-crust", version: "0.1.0" },
	// No dev.url: the bridge serves public/ itself, so `crust dev` works with no
	// Vite, no bundler, and no frontend build step.
	windows: [
		{
			label: "main",
			url: "/",
			width: WINDOW_DEFAULT.width,
			height: WINDOW_DEFAULT.height,
			minWidth: WINDOW_MIN.width,
			minHeight: WINDOW_MIN.height,
			title: "perch-crust",
		},
	],
	build: {
		// A dev run overwrites public/theme-boot.js; restore the inert stub before assets are read.
		beforeBuildCommand: "bun scripts/clear-theme-boot.ts",
		// Writes CFBundleURLTypes into Info.plist at build time. Registration is bundle-only:
		// `crust dev` has no Info.plist, so macOS never routes a perch:// URL to an unbundled run.
		urlScheme: "perch",
	},
	// A save may only write under the user's home, never / — an absolute prefix is required.
	fs: { scope: [homedir()] },
	// crust 0.2.9 surfaces. The terminal runs the host's login shell; the preview panel reads a file
	// inside the same fs.scope; the embedded browser may load only these origins, and each is scheme
	// plus host with no path. Edit the list to allow another site — it is read at launch.
	//
	// crust 0.2.33 made every spawn an explicit environment: PATH HOME TMPDIR TMP TEMP LANG LC_ALL
	// SHELL USER LOGNAME SSH_AUTH_SOCK USERPROFILE SystemRoot plus this list, and nothing else. That
	// is the security fix — a child that prints its environment must never see CRUST_BRIDGE_TOKEN,
	// CRUST_DEV_FILE or CRUST_CRASH_GUARD_TOKEN — so the entries below are names only, never a
	// wildcard and never process.env. SSH_AUTH_SOCK is already in that base list; naming it pins the
	// intent if the base ever narrows. A login shell re-sources ~/.zshrc, but this machine exports
	// none of the rest from an rc, so without these names the dock's terminal loses its git transport
	// (no push over ssh, no askpass helper) and its proxy on the first command a user types.
	pty: {
		envPassthrough: [
			"SSH_AUTH_SOCK",
			"GIT_ASKPASS",
			"GIT_TERMINAL_PROMPT",
			"GIT_SSH",
			"GIT_SSH_COMMAND",
			"GIT_SSH_VARIANT",
			"GIT_DIR",
			"GIT_WORK_TREE",
			"HTTP_PROXY",
			"HTTPS_PROXY",
			"NO_PROXY",
			"ALL_PROXY",
			"http_proxy",
			"https_proxy",
			"no_proxy",
			"all_proxy",
		],
	},
	preview: { width: 560, height: 420 },
	browser: { origins: ["https://github.com", "https://developer.mozilla.org"] },
	// The page calls `window.crust.invoke(name, args)` — the two-argument app form, which the client
	// sends as wire `app.invoke` with `{name, args}`. The gate resolves that to `app:<name>` and keeps
	// `app:invoke` as a second candidate, so the namespace grant below covers every command; naming
	// only `app:invoke` would also work, but it is the broad alias the skill warns about.
	security: {
		capabilities: [
			{ name: "app", actions: ["app:*"] },
			// `logging` is a plugin namespace: the page calls crust.invoke("logging", "tail", args),
			// the three-argument form. A plugin needs its own action and its own grant; without
			// `logging:tail` here the debug bar draws `forbidden` verbatim and stops retrying.
			// `write` is the capture seam's report: the host log never sees a page console.warn,
			// so every capture ending is written through this sink into app.jsonl.
			{ name: "logging", actions: ["logging:tail", "logging:write"] },
			// The multi-window menu row parks window.create on the page; the page owns the plugin
			// call because the window grant travels with its document, not with the backend.
			// The Window bar adds three more, named one by one — never the broad `window:*`.
			{
				name: "window",
				actions: [
					"window:create",
					"window:minimize",
					"window:maximize",
					"window:close",
					"window:capture",
					"window:label",
					// The View menu's Toggle Fullscreen reads the state then sets its inverse, both
					// from the page. Two narrow actions — never the broad `window:*`.
					"window:isFullscreen",
					"window:setFullscreen",
				],
			},
			// The page posts turn-done notifications itself. `notify` asks for authorization
			// on the first post; darwin has no permission probe, so only this action is granted.
			{ name: "notification", actions: ["notification:notify"] },
			// The debug bar's Save… control. Two narrow actions only: it picks a path and writes
			// text; it never reads, lists or deletes. fs.scope above bounds where that write lands.
			{ name: "dialog", actions: ["dialog:savePanel"] },
			{ name: "fs", actions: ["fs:writeTextFile", "fs:writeBinary"] },
			// The Help menu's Documentation / Open logs rows call crust's opener plugin from the
			// page. Two narrow actions only — never the broad `opener:*`.
			{ name: "opener", actions: ["opener:openUrl", "opener:openPath"] },
			// The terminal dock drives one real pty; every call is named, none is implied by `shell`.
			{
				name: "pty",
				actions: ["pty:open", "pty:write", "pty:resize", "pty:close", "pty:list"],
			},
			// The file rail's Preview action and its hide call. Paths are contained by fs.scope.
			{ name: "preview", actions: ["preview:show", "preview:hide"] },
			// The browser pane: one surface inside this window, bounded and closed by the page.
			{
				name: "browser",
				actions: [
					"browser:open",
					"browser:navigate",
					"browser:state",
					"browser:setBounds",
					"browser:close",
				],
			},
			// The `pick` screen seam drives the real Choose folder control through the page bridge.
			// The namespace still registers only with CRUST_TEST=1, so a shipped app cannot be driven.
			{ name: "testing", actions: ["testing:click"] },
		],
		grants: {
			main: [
				"app",
				"logging",
				"window",
				"notification",
				"dialog",
				"fs",
				"opener",
				"pty",
				"preview",
				"browser",
				"testing",
			],
		},
	},
} satisfies Config;
