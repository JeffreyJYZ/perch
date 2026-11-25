/**
 * The 8 s boot gate for one surface. Two endings matter: `ui.state` reached the
 * backend (the page's tick is running), or the page reported an error. Anything
 * else is a timeout with a named reason — never a silent 30 s PNG poll.
 */
export const BOOT_TIMEOUT_MS = 8_000;

export type BootWait = {
	state: boolean;
	error: string;
};

export async function waitForBoot(
	log: string,
	timeoutMs = BOOT_TIMEOUT_MS,
	pollMs = 100,
): Promise<BootWait> {
	const until = Date.now() + timeoutMs;
	while (Date.now() < until) {
		const text = await Bun.file(log).text();
		// The app's swallowed boot error and crust's own page.error tap share this token.
		const errorLine = text.split("\n").find((line) => line.includes("page.error"));
		if (errorLine) return { state: false, error: errorLine.trim() };
		if (text.includes("dispatch ui.state ok")) return { state: true, error: "" };
		await Bun.sleep(pollMs);
	}
	return { state: false, error: `boot timeout: ui.state not dispatched within ${timeoutMs}ms` };
}
