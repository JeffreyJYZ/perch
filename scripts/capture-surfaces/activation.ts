/**
 * The offscreen contract. A capture run may create and kill a process, never raise it.
 * crust's `testing.activation` decides whether the launch activates, defaulting to
 * `"on-demand"`; `"none"` is the documented alias for `never`. That policy covers
 * the activation selector only. An auxiliary window the harness opens itself is made
 * passive by passing `activate: false` to `window.create` at runtime; configured
 * `windows[]` has no `activate` key in the schema, so a config carrying one is invalid.
 */
export type ProbeConfig = {
	app?: { activate?: string };
	testing?: { activation?: string };
	windows?: Array<{ activate?: boolean }>;
};

/** Fail before any launch if the config would activate the app. */
export function assertNoActivation(config: ProbeConfig): void {
	if (config.testing?.activation !== "none" && config.testing?.activation !== "never") {
		throw new Error(
			`capture requires testing.activation="none" (alias for "never"), got ${JSON.stringify(config.testing?.activation)}`,
		);
	}
	if (config.app?.activate === "always" || config.app?.activate === "first") {
		throw new Error(`capture requires no app.activate raise, got "${config.app.activate}"`);
	}
	if (config.windows?.some((window) => Object.prototype.hasOwnProperty.call(window, "activate"))) {
		throw new Error(
			"capture refuses windows[].activate: that key is not in the configured window schema; pass activate: false to window.create for harness-opened windows",
		);
	}
}

/** Read-only frontmost token. `lsappinfo` only observes; it neither moves nor focuses anything. */
export async function frontmost(): Promise<string> {
	const proc = Bun.spawn(["lsappinfo", "front"], { stdout: "pipe", stderr: "ignore" });
	const out = (await new Response(proc.stdout).text()).trim();
	await proc.exited;
	return out;
}
