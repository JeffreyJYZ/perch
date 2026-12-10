/** The verdict vocabulary: zero elements is a failure, a shrunken row is a warning. */
import { expect, test } from "bun:test";
import type { SurfaceRun } from "./report.ts";
import { shrinkWarning, tally, unmeasuredReason } from "./verdict.ts";

const run = (overrides: Partial<SurfaceRun> = {}): SurfaceRun => ({
	surface: "keyboard-shortcuts",
	theme: "dark",
	count: 120,
	violations: [],
	evidence: "capture ok",
	...overrides,
});

test("a zero-element row is named, and says the harness refused rather than the UI failing", () => {
	const reason = unmeasuredReason(
		run({ count: 0, dumpCount: undefined, signals: ["capture missing", "no count line", "on active space 0"] }),
	);
	expect(reason).toContain("unmeasured: keyboard-shortcuts-dark measured 0 elements");
	expect(reason).toContain("harness refused, not a UI failure");
	expect(reason).toContain("capture missing, no count line, on active space 0");
});

test("a zero-element row with no signals still names the surface instead of reading clean", () => {
	const reason = unmeasuredReason(run({ count: 0 }));
	expect(reason).toContain("keyboard-shortcuts-dark");
	expect(reason).toContain("no dump");
});

test("a zero-element row is counted as unmeasured, never as a violation", () => {
	const counts = tally([run({ count: 0 })], new Map());
	expect(counts).toEqual({ violations: 0, unmeasured: 1, warnings: 0, harness: 0 });
});

test("a declared zero row (native panel) is neither unmeasured nor a warning", () => {
	const row = run({ surface: "preview", count: 0, declared: "native panel" });
	expect(unmeasuredReason(row)).toBe("");
	expect(tally([row], new Map()).unmeasured).toBe(0);
});

test("under 10% of the previous count is a warning carrying both counts", () => {
	const warning = shrinkWarning(run({ count: 41 }), 512);
	expect(warning).toContain("keyboard-shortcuts-dark measured 41 elements, 8% of previous 512");
	expect(warning).toContain("warning");
	expect(tally([run({ count: 41 })], new Map([["keyboard-shortcuts-dark", 512]])).warnings).toBe(1);
});

test("a row at 10% of the previous count is not suspicious, and neither is a missing or zero baseline", () => {
	expect(shrinkWarning(run({ count: 52 }), 512)).toBe("");
	expect(shrinkWarning(run({ count: 2 }), 20)).toBe("");
	expect(shrinkWarning(run({ count: 5 }), undefined)).toBe("");
	expect(shrinkWarning(run({ count: 5 }), 0)).toBe("");
	expect(tally([run({ count: 52 })], new Map([["keyboard-shortcuts-dark", 512]])).warnings).toBe(0);
});

test("an unmeasured row is never also warned about shrinking", () => {
	expect(shrinkWarning(run({ count: 0 }), 512)).toBe("");
});
