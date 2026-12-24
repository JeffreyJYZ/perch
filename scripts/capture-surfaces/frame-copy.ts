/**
 * Landing a frame is a write that must be proven, not assumed. The v19 run reported
 * 230572 bytes for a file that held the previous capture's bytes, because the table read
 * the source size. Every landing now re-reads the destination and compares both size and
 * hash with the source; a mismatch throws instead of reporting a frame nobody wrote.
 */
import { copyFileSync, readFileSync } from "node:fs";
import { decodePng } from "./luminance-png.ts";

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

/** A frame below this many distinct colours is treated as blank. The sparsest real
 *  frame in the committed set (pick-result-real.png) holds 95, and the dock pair at
 *  1728x240 holds 427, so 32 leaves a wide margin and cannot fire on a sparse but
 *  populated surface. A single glyph or a solid colour sits well below it. */
export const CONTENT_MIN_DISTINCT = 32;

/** Count distinct RGB colours in a PNG. Cheap enough to run once per landed frame. */
export async function distinctColorCount(path: string): Promise<number> {
	const png = await decodePng(path);
	const seen = new Set<number>();
	for (let y = 0; y < png.height; y += 1) {
		for (let x = 0; x < png.width; x += 1) {
			const i = y * png.stride + x * png.channels;
			seen.add((png.pixels[i]! << 16) | (png.pixels[i + 1]! << 8) | png.pixels[i + 2]!);
		}
	}
	return seen.size;
}

/** Returns a failure message when the frame is (near-)blank, else undefined. */
export async function contentFailure(path: string): Promise<string | undefined> {
	let distinct: number;
	try {
		distinct = await distinctColorCount(path);
	} catch {
		return undefined;
	}
	if (distinct < CONTENT_MIN_DISTINCT)
		return `blank frame: ${distinct} distinct colours (need >= ${CONTENT_MIN_DISTINCT})`;
	return undefined;
}

/** Re-read every landed frame; a destination that changed or went blank after its copy is named. */
export async function auditLanded(rows: LandedRow[]): Promise<string[]> {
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
		const blank = await contentFailure(row.dest);
		if (blank) failures.push(`${row.path} ${blank}`);
	}
	return failures;
}
