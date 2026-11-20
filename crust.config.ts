import type { CrustConfig } from "crust";

export default {
	app: { id: "app.crust.perch-crust", name: "perch-crust", version: "0.1.0" },
	// No dev.url: the bridge serves public/ itself, so `crust dev` works with no
	// Vite, no bundler, and no frontend build step.
	windows: [{ label: "main", url: "/", width: 900, height: 640, title: "perch-crust" }],
	// The page calls `window.crust.invoke(name, args)` — the two-argument app form, which the client
	// sends as wire `app.invoke` with `{name, args}`. The gate resolves that to `app:<name>` and keeps
	// `app:invoke` as a second candidate, so the namespace grant below covers every command; naming
	// only `app:invoke` would also work, but it is the broad alias the skill warns about.
	security: {
		capabilities: [{ name: "app", actions: ["app:*"] }],
		grants: { main: ["app"] },
	},
} satisfies CrustConfig;
