/**
 * The offscreen contract. A capture run may create and kill a process, never raise it.
 * crust's `testing.activation: "none"` makes `launchActivateMode` answer `"never"`,
 * so no window create sends an AppKit raise selector; `window.capture` still works
 * because it snapshots the WKWebView itself, not the display.
 */
export type ProbeConfig = {
	app?: { activate?: string };
	testing?: { activation?: string };
	windows?: Array<{ activate?: boolean }>;
};

/** Fail before any launch if the config would activate the app. */
export function assertNoActivation(config: ProbeConfig): void {
	if (config.testing?.activation !== "none") {
		throw new Error(
			`capture requires testing.activation="none", got ${JSON.stringify(config.testing?.activation)}`,
		);
	}
	if (config.app?.activate === "always" || config.app?.activate === "first") {
		throw new Error(`capture requires no app.activate raise, got "${config.app.activate}"`);
	}
	if (config.windows?.some((window) => window.activate === true)) {
		throw new Error("capture requires no window.activate: true");
	}
}

/** Read-only frontmost token. `lsappinfo` only observes; it neither moves nor focuses anything. */
export async function frontmost(): Promise<string> {
	const proc = Bun.spawn(["lsappinfo", "front"], { stdout: "pipe", stderr: "ignore" });
	const out = (await new Response(proc.stdout).text()).trim();
	await proc.exited;
	return out;
}
