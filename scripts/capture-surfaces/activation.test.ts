/** The no-activation contract is a run gate, not a comment. */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { assertNoActivation, type ProbeConfig } from "./activation.ts";

const offline: ProbeConfig = {
	app: { activate: "never" },
	testing: { activation: "none" },
	windows: [{ activate: false }],
};

describe("assertNoActivation", () => {
	test("accepts the offscreen probe config", () => {
		expect(() => assertNoActivation(offline)).not.toThrow();
	});

	test("refuses auto and on-demand activation", () => {
		for (const activation of [undefined, "auto", "on-demand"]) {
			expect(() => assertNoActivation({ ...offline, testing: { activation } })).toThrow(
				/testing\.activation/,
			);
		}
	});

	test("refuses an app or window raise", () => {
		expect(() => assertNoActivation({ ...offline, app: { activate: "always" } })).toThrow(
			/app\.activate/,
		);
		expect(() => assertNoActivation({ ...offline, windows: [{ activate: true }] })).toThrow(
			/window\.activate/,
		);
	});
});

describe("no focus-taking tools", () => {
	const root = join(import.meta.dir, "..");
	const sources = [
		"capture-surfaces.ts",
		"capture-surfaces/boot.ts",
		"capture-surfaces/activation.ts",
	];

	test.each(sources)("%s takes no screen and activates nothing", (name) => {
		const text = readFileSync(join(root, name), "utf8");
		for (const forbidden of [
			"probe-run",
			"screencapture",
			"osascript",
			"open -a",
			"activateIgnoringOtherApps",
		]) {
			expect(text).not.toContain(forbidden);
		}
	});
});
