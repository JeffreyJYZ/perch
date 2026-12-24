/** The corner sampler must preserve every committed verdict and fix the veiled-dialog case. */
import { deflateSync } from "node:zlib";
import { expect, test } from "bun:test";
import { cleanDir, committedRealFrames, materialize, tempDir } from "./committed-frames.ts";
import { DARK_MAX, LIGHT_MIN, medianLuminance, themeSurface, themeSurfaceOk } from "./luminance.ts";

// Real work in these tests runs longer than bun's 5s default under full-suite load.
const TEST_TIMEOUT_MS = 15_000;

type Verdict = { band: string; pass: boolean };

function verdict(luminance: number, theme: "dark" | "light"): Verdict {
	return {
		band: luminance <= DARK_MAX ? "dark" : luminance >= LIGHT_MIN ? "light" : "between",
		pass: theme === "light" ? luminance >= LIGHT_MIN : luminance <= DARK_MAX,
	};
}

/** 8-bit RGB PNG from a pixel callback; no capture, no app, no focus change. */
function png(width: number, height: number, at: (x: number, y: number) => number): Uint8Array {
	const raw = Buffer.alloc(height * (1 + width * 3));
	for (let y = 0; y < height; y += 1) {
		const row = y * (1 + width * 3);
		raw[row] = 0;
		for (let x = 0; x < width; x += 1) {
			const value = at(x, y);
			raw[row + 1 + x * 3] = value;
			raw[row + 2 + x * 3] = value;
			raw[row + 3 + x * 3] = value;
		}
	}
	const table = Array.from({ length: 256 }, (_, n) => {
		let c = n;
		for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		return c >>> 0;
	});
	const crc = (bytes: Buffer) => {
		let c = 0xffffffff;
		for (const byte of bytes) c = table[(c ^ byte) & 255]! ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type: string, data: Buffer) => {
		const size = Buffer.alloc(4);
		size.writeUInt32BE(data.length);
		const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
		const sum = Buffer.alloc(4);
		sum.writeUInt32BE(crc(body));
		return Buffer.concat([size, body, sum]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8;
	ihdr[9] = 2;
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk("IHDR", ihdr),
		chunk("IDAT", deflateSync(raw)),
		chunk("IEND", Buffer.alloc(0)),
	]);
}

/** Surfaces whose committed frames carry a modal scrim by design. */
const SCRIM_SURFACES = new Set(["pick"]);

function surfaceName(frame: string): string {
	return frame.split("/").at(-1)!.replace(/-(?:dark|light)-real\.png$/, "");
}

test("corner sampler matches the whole-frame verdict except on scrim surfaces", async () => {
	const dir = tempDir("perch-surface-");
	try {
		const frames = committedRealFrames();
		expect(frames.length).toBeGreaterThan(0);
		const paths = materialize(frames, dir);
		const diffs: string[] = [];
		const exceptions: string[] = [];
		let identical = 0, plain = 0;
		for (let i = 0; i < frames.length; i += 1) {
			const frame = frames[i]!;
			const theme = frame.includes("-dark-real.png") ? "dark" : "light";
			const before = verdict(await medianLuminance(paths[i]!), theme);
			const sampled = await themeSurface(paths[i]!, theme);
			const after: Verdict = {
				band: sampled.median <= DARK_MAX ? "dark" : sampled.median >= LIGHT_MIN ? "light" : "between",
				pass: themeSurfaceOk(theme, sampled),
			};
			if (SCRIM_SURFACES.has(surfaceName(frame))) {
				// The scrim dims the whole frame; only the corner verdict is trusted.
				if (after.band !== theme || !after.pass)
					diffs.push(`${frame}: scrim corner=${JSON.stringify(after)}, expected ${theme}`);
				exceptions.push(frame);
				continue;
			}
			plain += 1;
			if (JSON.stringify(before) === JSON.stringify(after)) identical += 1;
			else diffs.push(`${frame}: before=${JSON.stringify(before)} after=${JSON.stringify(after)}`);
		}
		console.log(`equivalence: ${identical}/${plain} identical (non-scrim)`);
		console.log(`scrim exceptions: ${exceptions.join(", ") || "none"}`);
		expect(diffs.join("\n")).toBe("");
		expect(identical).toBe(plain);
	} finally {
		cleanDir(dir);
	}
}, 120000);

test("a veiled dialog passes light where the whole-frame median fails", async () => {
	const dir = tempDir("perch-veil-");
	try {
		const frame = `${dir}/veiled.png`;
		await Bun.write(frame, png(400, 400, (x, y) =>
			x >= 100 && x < 300 && y >= 100 && y < 300 ? 246 : 50));
		expect(await medianLuminance(frame)).toBeLessThan(LIGHT_MIN);
		const sampled = await themeSurface(frame, "light");
		expect(sampled.median).toBeGreaterThanOrEqual(LIGHT_MIN);
		expect(themeSurfaceOk("light", sampled)).toBe(true);
	} finally {
		cleanDir(dir);
	}
}, TEST_TIMEOUT_MS);

test("a dark canvas with a lighter card in the middle uses the window corners", async () => {
	const dir = tempDir("perch-canvas-");
	try {
		const frame = `${dir}/canvas.png`;
		await Bun.write(frame, png(400, 400, (x, y) => {
			if (x >= 100 && x < 300 && y >= 100 && y < 300) return x % 40 < 12 ? 200 : 48;
			return 10;
		}));
		const sampled = await themeSurface(frame, "dark");
		expect(sampled.median).toBeLessThanOrEqual(DARK_MAX);
		expect(sampled.mean).toBeLessThanOrEqual(DARK_MAX);
		expect(sampled.median).toBeLessThan(40);
	} finally {
		cleanDir(dir);
	}
}, TEST_TIMEOUT_MS);

test("the corner mean assertion rejects a dark frame labelled light", () => {
	expect(themeSurfaceOk("light", { median: 23, mean: 140 })).toBe(false);
	expect(themeSurfaceOk("dark", { median: 23, mean: 140 })).toBe(false);
	expect(themeSurfaceOk("dark", { median: 23, mean: 24 })).toBe(true);
}, TEST_TIMEOUT_MS);
