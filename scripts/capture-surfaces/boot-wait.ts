/**
 * The bounded boot gate for one surface. Two endings matter: every required
 * backend dispatch (including both `session.new` calls on `tabs`) reached the
 * log, or the page reported an error. Anything else is a named timeout — never
 * a silent PNG poll, never a boot that counted only the first dispatch.
 */
export const BOOT_TIMEOUT_MS = 8_000;

/** Only these parked actions cross the bridge and earn a `dispatch <name> ok` line. */
export const BACKEND_ACTIONS = new Set(["session.new", "session.open", "settings.save"]);

export type DispatchRequirement = { action: string; count: number };

export type BootWait = {
	state: boolean;
	error: string;
};

/**
 * From the parked actions to the backend lines that prove every seam ran. A
 * seed opens one session even when no action parks; `tabs` parks two new
 * sessions and must see two opens before its frame can be trusted.
 */
export function requiredDispatches(actions: string[], seed?: string): DispatchRequirement[] {
	const counts = new Map<string, number>();
	for (const action of actions) {
		if (BACKEND_ACTIONS.has(action)) counts.set(action, (counts.get(action) ?? 0) + 1);
	}
	// Every created session is opened by the page; a fixture opens one even with no action.
	const opens = counts.get("session.new") ?? (seed ? 1 : 0);
	if (opens) counts.set("session.open", Math.max(opens, counts.get("session.open") ?? 0));
	return [...counts].map(([action, count]) => ({ action, count }));
}

function missing(text: string, required: DispatchRequirement[]): string {
	for (const { action, count } of required) {
		const seen = text.split(`dispatch ${action} ok`).length - 1;
		if (seen < count) return `${action} ${seen}/${count}`;
	}
	return "";
}

/**
 * A frame taken before the last required dispatch shows an unfinished surface,
 * so it is not a capture of it. Once the capture line exists, order is checkable.
 */
export function convergenceFailure(text: string, required: DispatchRequirement[]): string {
	const lines = text.split("\n");
	const captureAt = lines.findIndex((line) => line.includes("capture wrote "));
	if (captureAt < 0) return "";
	for (const { action } of required) {
		let last = -1;
		for (let i = 0; i < lines.length; i += 1) {
			if (lines[i]!.includes(`dispatch ${action} ok`)) last = i;
		}
		if (last > captureAt) return `capture preceded dispatch ${action} ok`;
	}
	return "";
}

export async function waitForBoot(
	log: string,
	timeoutMs = BOOT_TIMEOUT_MS,
	pollMs = 100,
	required: DispatchRequirement[] = [],
): Promise<BootWait> {
	const until = Date.now() + timeoutMs;
	while (Date.now() < until) {
		const text = await Bun.file(log).text();
		// The app's swallowed boot error and crust's own page.error tap share this token.
		const errorLine = text.split("\n").find((line) => line.includes("page.error"));
		if (errorLine) return { state: false, error: errorLine.trim() };
		if (text.includes("dispatch ui.state ok") && !missing(text, required))
			return { state: true, error: "" };
		await Bun.sleep(pollMs);
	}
	const text = await Bun.file(log).text();
	const absent = missing(text, required);
	const detail = absent
		? `missing dispatch ${absent}`
		: "ui.state not dispatched";
	return { state: false, error: `boot timeout: ${detail} within ${timeoutMs}ms` };
}
