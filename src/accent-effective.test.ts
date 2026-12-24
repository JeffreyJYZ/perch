import { afterEach, expect, test } from "bun:test";
import { clearForcedAccent, effectiveAccent, setForcedAccent } from "./accent-effective.ts";

afterEach(clearForcedAccent);

test("without a dev override the stored choice passes through", () => {
	for (const choice of ["system", "indigo", "green", "violet"] as const) {
		expect(effectiveAccent(choice)).toBe(choice);
	}
});

test("a valid dev override wins over the stored choice", () => {
	setForcedAccent("teal");
	expect(effectiveAccent("green")).toBe("teal");
	expect(effectiveAccent("system")).toBe("teal");
});

test("clearing the override restores the stored choice", () => {
	setForcedAccent("amber");
	clearForcedAccent();
	expect(effectiveAccent("green")).toBe("green");
});
