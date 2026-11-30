/**
 * Landing a frame is a write that must be proven, not assumed. The v19 run reported
 * 230572 bytes for a file that held the previous capture's bytes, because the table read
 * the source size. Every landing now re-reads the destination and compares both size and
 * hash with the source; a mismatch throws instead of reporting a frame nobody wrote.
 */
import { copyFileSync, readFileSync } from "node:fs";

export type Landed = { bytes: number; hash: string };

/** Same shape as `png().hash`, so a row's hash is always the destination's real bytes. */
export function digest(bytes: Uint8Array): string {
	return new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 12);
}

/** Copy `source` onto `destination`, then prove the destination holds exactly those bytes. */
export function landFrame(source: string, destination: string): Landed {
	const expected = readFileSync(source);
	copyFileSync(source, destination);
	const landed = readFileSync(destination);
	if (landed.length !== expected.length) {
		throw new Error(
			`copy size mismatch: source ${expected.length}B, destination ${landed.length}B at ${destination}`,
		);
	}
	const want = digest(expected);
	const have = digest(landed);
	if (want !== have) {
		throw new Error(`copy hash mismatch: source ${want}, destination ${have} at ${destination}`);
	}
	return { bytes: landed.length, hash: have };
}

export type LandedRow = { path: string; dest?: string; hash?: string };

/** Re-read every landed frame; a destination that changed after its copy is named. */
export function auditLanded(rows: LandedRow[]): string[] {
	const failures: string[] = [];
	for (const row of rows) {
		if (!row.dest || !row.hash) continue;
		let have: string;
		try {
			have = digest(readFileSync(row.dest));
		} catch (error) {
			failures.push(`${row.path} missing after landing: ${String(error)}`);
			continue;
		}
		if (have !== row.hash)
			failures.push(`${row.path} changed after landing: wrote ${row.hash}, now ${have}`);
	}
	return failures;
}
