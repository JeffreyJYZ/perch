/**
 * Fixture clocks are relative. An absolute epoch in a committed fixture ages the
 * moment it is written: weeks later the seeded session falls out of the digest's
 * seven-day window while the rail still reads a stale "19d ago" for a session
 * that was never old. The seed resolves these offsets against the boot clock.
 *
 * Every timestamp-bearing fixture uses the same shape: `atOffsetMs` is
 * milliseconds after one session anchor, and the anchor sits `SEED_CLOCK_AGE_MS`
 * behind the clock that runs the seed. Keeping the offsets instead of epochs
 * preserves the fixture's own spacing byte-for-byte and removes the date that
 * used to rot.
 */

/** How far behind the boot clock the fixture anchor lands. */
export const SEED_CLOCK_AGE_MS = 2 * 60 * 60 * 1000;

/** The one anchor every fixture offset is measured from. */
export function seedAnchor(now: number): number {
	return now - SEED_CLOCK_AGE_MS;
}

/** Resolve a fixture's `atOffsetMs` into the epoch the store expects. */
export function seedAt(now: number, offsetMs: number): number {
	return seedAnchor(now) + offsetMs;
}

/** Fixture offsets must be plain finite numbers; a bad one refuses the seed. */
export function seedOffset(value: unknown): number | undefined {
	return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
