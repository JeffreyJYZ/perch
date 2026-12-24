/** Parse the `when` field. `now` is injected so no test waits on a real clock. */
import { MAX_AHEAD_MS, REFUSAL } from "./limits.ts";

export type WhenAnswer = { ok: true; dueAt: number } | { ok: false; reason: string };

const OFFSET = /^\+(\d+)([mhd])$/;
const UNIT_MS = { m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
const ISO = /^\d{4}-\d{2}-\d{2}T/;

export function parseWhen(input: unknown, now: number): WhenAnswer {
	if (typeof input !== "string" || input.trim() === "") {
		return { ok: false, reason: REFUSAL.when };
	}
	const raw = input.trim();
	let dueAt: number;
	const offset = OFFSET.exec(raw);
	if (offset) {
		const amount = Number(offset[1]);
		const unit = offset[2] as keyof typeof UNIT_MS;
		if (!Number.isSafeInteger(amount)) {
			return { ok: false, reason: REFUSAL.when };
		}
		dueAt = now + amount * UNIT_MS[unit];
	} else {
		// A bare date or a relative phrase is not a time; only an ISO timestamp is.
		if (!ISO.test(raw)) return { ok: false, reason: REFUSAL.when };
		dueAt = Date.parse(raw);
		if (!Number.isFinite(dueAt)) return { ok: false, reason: REFUSAL.when };
	}
	if (dueAt <= now) return { ok: false, reason: REFUSAL.past };
	if (dueAt > now + MAX_AHEAD_MS) return { ok: false, reason: REFUSAL.tooFar };
	return { ok: true, dueAt };
}
