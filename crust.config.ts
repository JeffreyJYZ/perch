import { homedir } from "node:os";
import type { CrustConfig } from "crust";

// The local type shim predates `fs`; keep the config honest at runtime, where crust validates
// fs.scope itself. homedir() is absolute on every host, never the root the brief forbids.
type Config = CrustConfig & { fs?: { scope: string[] } };

export default {
	app: { id: "app.crust.perch-crust", name: "perch-crust", version: "0.1.0" },
	// No dev.url: the bridge serves public/ itself, so `crust dev` works with no
	// Vite, no bundler, and no frontend build step.
	windows: [{ label: "main", url: "/", width: 900, height: 640, title: "perch-crust" }],
	build: {
		// Writes CFBundleURLTypes into Info.plist at build time. Registration is bundle-only:
		// `crust dev` has no Info.plist, so macOS never routes a perch:// URL to an unbundled run.
		urlScheme: "perch",
	},
	// A save may only write under the user's home, never / — an absolute prefix is required.
	fs: { scope: [homedir()] },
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
			{ name: "logging", actions: ["logging:tail"] },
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
		],
		grants: { main: ["app", "logging", "window", "notification", "dialog", "fs", "opener"] },
	},
} satisfies Config;
