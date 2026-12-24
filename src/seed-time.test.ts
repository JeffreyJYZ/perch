import { expect, test } from "bun:test";
import { SEED_CLOCK_AGE_MS, seedAnchor, seedAt, seedOffset } from "./seed-time.ts";

const NOW = Date.UTC(2026, 11, 15, 10, 0, 0);

test("the fixture anchor sits behind the boot clock, never on a fixed epoch", () => {
	expect(SEED_CLOCK_AGE_MS).toBe(2 * 60 * 60 * 1000);
	expect(seedAnchor(NOW)).toBe(NOW - SEED_CLOCK_AGE_MS);
	expect(seedAt(NOW, 0)).toBe(seedAnchor(NOW));
	expect(seedAt(NOW, 1000)).toBe(seedAnchor(NOW) + 1000);
	// A different boot moves every resolved time with it.
	expect(seedAt(NOW + 86_400_000, 0)).toBe(seedAt(NOW, 0) + 86_400_000);
});

test("only finite numeric offsets survive validation", () => {
	expect(seedOffset(0)).toBe(0);
	expect(seedOffset(600000)).toBe(600000);
	for (const bad of [undefined, null, "0", Number.NaN, Number.POSITIVE_INFINITY]) {
		expect(seedOffset(bad)).toBeUndefined();
	}
});
