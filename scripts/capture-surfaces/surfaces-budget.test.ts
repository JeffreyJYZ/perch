/** The short delay is only for rows whose frame is gated by a readiness selector. */
import { expect, test } from "bun:test";
import { SURFACES } from "./surfaces.ts";
import { READY_CAPTURE_MS } from "./capture-budget.ts";

test("readiness-gated surfaces keep their selector and use the short delay", () => {
	const gated = SURFACES.filter((surface) => surface.ready && !surface.readyBudgetMs);
	const names = [...new Set(gated.map((surface) => surface.name))].sort();
	expect(names).toEqual(
		[
			"digest", "extensions", "mcp-servers", "model", "model picker", "palette",
			"review", "snippets", "transcript", "transcript-bottom", "worktrees",
		].sort(),
	);
	expect(names).toHaveLength(11);
	for (const surface of gated) {
		expect(surface.ready).toBeTruthy();
		expect(surface.captureMs).toBe(READY_CAPTURE_MS);
	}
});

test("a timeout-budgeted surface and every un-gated surface keep their delay", () => {
	// The browser-dock failure row's budget is a timeout, not a paint wait.
	for (const surface of SURFACES.filter((surface) => surface.name === "browser-dock-error")) {
		expect(surface.ready).toBeTruthy();
		expect(surface.captureMs).toBeGreaterThan(30000);
		expect(surface.readyBudgetMs).toBeGreaterThan(30000);
	}
	// No selector means time is the only guarantee, so those rows are untouched.
	for (const surface of SURFACES.filter((surface) => !surface.ready)) {
		expect(surface.captureMs).toBeGreaterThanOrEqual(2500);
	}
});
