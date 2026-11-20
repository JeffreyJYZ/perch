import { expect, test } from "bun:test";
import { MAX_AHEAD_MS, REFUSAL } from "./limits.ts";
import { parseWhen } from "./when.ts";

const NOW = 1_700_000_000_000;

test("relative offsets become absolute due times", () => {
	for (const [when, ms] of [
		["+30m", 30 * 60_000],
		["+2h", 2 * 3_600_000],
		["+1d", 86_400_000],
	] as const) {
		const answer = parseWhen(when, NOW);
		expect(answer).toEqual({ ok: true, dueAt: NOW + ms });
	}
});

test("an ISO timestamp is accepted", () => {
	const iso = new Date(NOW + 60_000).toISOString();
	expect(parseWhen(iso, NOW)).toEqual({ ok: true, dueAt: NOW + 60_000 });
});

test("a past time is refused", () => {
	expect(parseWhen(new Date(NOW - 1).toISOString(), NOW)).toEqual({
		ok: false,
		reason: REFUSAL.past,
	});
	expect(parseWhen("+0m", NOW)).toEqual({ ok: false, reason: REFUSAL.past });
});

test("a time more than 30 days out is refused", () => {
	const iso = new Date(NOW + MAX_AHEAD_MS + 1).toISOString();
	expect(parseWhen(iso, NOW)).toEqual({ ok: false, reason: REFUSAL.tooFar });
	expect(parseWhen("+31d", NOW)).toEqual({ ok: false, reason: REFUSAL.tooFar });
});

test("a shape that is not an offset or ISO timestamp is refused", () => {
	for (const when of ["", "soon", "30m", 42, undefined, "not-a-date"]) {
		expect(parseWhen(when, NOW)).toEqual({ ok: false, reason: REFUSAL.when });
	}
});
