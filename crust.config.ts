import type { CrustConfig } from "crust";

export default {
	app: { id: "app.crust.perch-crust", name: "perch-crust", version: "0.1.0" },
	// No dev.url: the bridge serves public/ itself, so `crust dev` works with no
	// Vite, no bundler, and no frontend build step.
	windows: [{ label: "main", url: "/", width: 900, height: 640, title: "perch-crust" }],
	// The page calls `window.crust.invoke("app", "<command>", args)` for every backend command, and
	// the bridge asks `actionOf("app", command)` — i.e. `app:session.list`, `app:settings.save`, … —
	// so the grant has to cover the whole namespace. Naming `app:invoke` alone matches only that one
	// literal action and every real call comes back `app.<command> refused`.
	security: {
		capabilities: [{ name: "app", actions: ["app:*"] }],
		grants: { main: ["app"] },
	},
} satisfies CrustConfig;
