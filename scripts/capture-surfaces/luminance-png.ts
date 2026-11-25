/** PNG decode and native downscale for the luminance samplers. No band judgement here. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";

export type Png = {
	width: number;
	height: number;
	channels: number;
	stride: number;
	pixels: Buffer;
};

/** Native resample width. Narrow enough to be cheap, wide enough to keep medians stable. */
export const RESAMPLE_WIDTH = 96;

/** Decode IDAT with PNG filters 0–4. Throws on any format the harness should never produce. */
export async function decodePng(path: string): Promise<Png> {
	const bytes = Buffer.from(await Bun.file(path).arrayBuffer());
	if (bytes.subarray(1, 4).toString("ascii") !== "PNG") throw new Error(`${path}: not a PNG`);
	let at = 8;
	let width = 0, height = 0, depth = 0, color = 0, interlace = 0;
	const idat: Buffer[] = [];
	while (at < bytes.length) {
		const size = bytes.readUInt32BE(at);
		const type = bytes.toString("ascii", at + 4, at + 8);
		const data = bytes.subarray(at + 8, at + 8 + size);
		if (type === "IHDR") {
			width = data.readUInt32BE(0);
			height = data.readUInt32BE(4);
			depth = data[8]!;
			color = data[9]!;
			interlace = data[12]!;
		} else if (type === "IDAT") idat.push(Buffer.from(data));
		else if (type === "IEND") break;
		at += 12 + size;
	}
	if (depth !== 8 || interlace !== 0) throw new Error(`${path}: unsupported PNG depth/interlace`);
	const channels = color === 6 ? 4 : color === 2 ? 3 : 0;
	if (!channels) throw new Error(`${path}: unsupported PNG colour type ${color}`);
	const raw = inflateSync(Buffer.concat(idat));
	const stride = width * channels;
	const pixels = Buffer.alloc(height * stride);
	let pos = 0;
	for (let y = 0; y < height; y += 1) {
		const filter = raw[pos++]!;
		for (let x = 0; x < stride; x += 1) {
			const value = raw[pos++]!;
			const a = x >= channels ? pixels[y * stride + x - channels]! : 0;
			const b = y > 0 ? pixels[(y - 1) * stride + x]! : 0;
			const c = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels]! : 0;
			let out = value;
			if (filter === 1) out += a;
			else if (filter === 2) out += b;
			else if (filter === 3) out += Math.floor((a + b) / 2);
			else if (filter === 4) {
				const guess = a + b - c;
				const pa = Math.abs(guess - a), pb = Math.abs(guess - b), pc = Math.abs(guess - c);
				out += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
			}
			pixels[y * stride + x] = out & 255;
		}
	}
	return { width, height, channels, stride, pixels };
}

/** Native `sips` downscale; both samplers read the same small image. */
export async function resampledPng(path: string): Promise<Png> {
	const dir = mkdtempSync(join(tmpdir(), "perch-lum-"));
	const small = join(dir, "frame.png");
	try {
		const proc = Bun.spawnSync(
			["sips", "--resampleWidth", String(RESAMPLE_WIDTH), path, "--out", small],
			{ stdout: "ignore", stderr: "pipe" },
		);
		if (proc.exitCode !== 0) {
			const detail = new TextDecoder().decode(proc.stderr).trim();
			throw new Error(`${path}: sips resample failed (${detail})`);
		}
		return await decodePng(small);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
