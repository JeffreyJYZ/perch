/**
 * Prove a frame's theme from pixels, not its filename. PNGs from `window.capture`
 * are 8-bit non-interlaced RGB/RGBA. Median luminance over a whole-frame grid is
 * immune to both dark-theme white buttons and light-theme modal veils: measured
 * medians are <= 23 for dark frames and >= 111 for light frames.
 */
import { inflateSync } from "node:zlib";

type Png = { width: number; height: number; channels: number; stride: number; pixels: Buffer };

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

/** Median luminance of an 8px grid over the whole frame. */
export async function medianLuminance(path: string): Promise<number> {
	const { width, height, channels, stride, pixels } = await decodePng(path);
	const values: number[] = [];
	for (let y = 0; y < height; y += 8) {
		for (let x = 0; x < width; x += 8) {
			const i = y * stride + x * channels;
			values.push(0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!);
		}
	}
	if (!values.length) throw new Error(`${path}: empty luminance grid`);
	values.sort((a, b) => a - b);
	return Math.round(values[Math.floor(values.length / 2)]!);
}

/** Measured bands: dark <= 23, light >= 111. Margins cover both buttons and veils. */
export const DARK_MAX = 60;
export const LIGHT_MIN = 80;

export function themeLuminanceOk(theme: "light" | "dark", luminance: number): boolean {
	return theme === "light" ? luminance >= LIGHT_MIN : luminance <= DARK_MAX;
}
