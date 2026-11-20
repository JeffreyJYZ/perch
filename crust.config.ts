import type { CrustConfig } from "crust";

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
			{ name: "window", actions: ["window:create"] },
			// The page posts turn-done notifications itself. Both actions are needed: the
			// mount asks permission once, then each hidden boundary posts one notify.
			{ name: "notification", actions: ["notification:notify", "notification:requestPermission"] },
		],
		grants: { main: ["app", "logging", "window", "notification"] },
	},
} satisfies CrustConfig;
