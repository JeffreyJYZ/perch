import type { CrustConfig } from "crust";

export default {
	app: { id: "app.crust.perch-crust", name: "perch-crust", version: "0.1.0" },
	// No dev.url: the bridge serves public/ itself, so `crust dev` works with no
	// Vite, no bundler, and no frontend build step.
	windows: [{ label: "main", url: "/", width: 900, height: 640, title: "perch-crust" }],
	// The page calls `window.crust.invoke("app", "<command>", args)` for every backend command — the
	// three-argument plugin:command form — so the wire action is `app:session.list`,
	// `app:settings.save`, … and the grant must cover the namespace. `app:invoke` is the broad alias
	// for the two-argument form (`invoke("greet", args)` → wire `app.invoke`), which is not what this
	// page uses; with only that granted, every call comes back `forbidden`.
	security: {
		capabilities: [{ name: "app", actions: ["app:*"] }],
		grants: { main: ["app"] },
	},
} satisfies CrustConfig;
