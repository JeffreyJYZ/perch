/** The Space contract is a run gate: a probe that lands on the owner's Space measures nothing. */
import { describe, expect, test } from "bun:test";
import { assertOwnSpace, spacePlacement, spaceProblem, spaceRefusal } from "./space.ts";

const PLACED = "  space     window 501 on Space 12, which no display shows";
const REFUSED =
	'crust: testing.space "own" could not place this window: every Space is shown by a display (2781); a move would be visible';

describe("spaceProblem", () => {
	test("a placed window is clean", () => {
		expect(spaceProblem(PLACED, true)).toBe("");
	});

	test("the refusal is returned verbatim, even when the boot failed earlier", () => {
		const text = `boot noise\n${REFUSED}\n`;
		expect(spaceRefusal(text)).toBe(REFUSED);
		expect(spaceProblem(text, false)).toBe(`space refused: ${REFUSED}`);
	});

	test("every refusal shape crust can raise is named", () => {
		for (const text of [
			'crust: testing.space "own" needs private SkyLight Space calls (SLSMoveWindowsToManagedSpace), which this linux platform does not have',
			'crust: testing.space "own" could not move window 12 to Space 7: SkyLight refused the move',
			'crust: testing.space "own" could not place this window: no managed display was readable, so no Space is known to be hidden',
		]) {
			expect(spaceProblem(text, true).startsWith("space refused: ")).toBe(true);
		}
	});

	test("a boot with no placement line fails by name instead of assuming the current Space", () => {
		const problem = spaceProblem("window created\n", true);
		expect(problem).toContain("space not placed");
		expect(problem).toContain("owner's Space");
	});

	test("a launch that never created a window reports its own cause, not a space guess", () => {
		expect(spaceProblem("config invalid\n", false)).toBe("");
	});

	test("the proof line survives an indented or reworded log prefix", () => {
		expect(spacePlacement(`2026-01-01 INFO ${PLACED}`)).not.toBe("");
	});
});

describe("assertOwnSpace", () => {
	test("accepts the probe config", () => {
		expect(() => assertOwnSpace({ testing: { space: "own" } })).not.toThrow();
	});

	test("refuses a config that dropped the option", () => {
		for (const testing of [undefined, {}, { space: "off" }]) {
			expect(() => assertOwnSpace({ testing })).toThrow(/testing\.space="own"/);
		}
	});
});
