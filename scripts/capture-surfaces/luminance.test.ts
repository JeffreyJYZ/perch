import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { expect, test } from "bun:test";
import { DARK_MAX, LIGHT_MIN, medianLuminance, themeLuminanceOk } from "./luminance.ts";

/** Minimal 8-bit RGB PNG: one filtered scanline per row, no interlace. */
function solidPng(rgb: [number, number, number]): Uint8Array {
	const width = 64, height = 64;
	const raw = Buffer.alloc(height * (1 + width * 3));
	for (let y = 0; y < height; y += 1) {
		const row = y * (1 + width * 3);
		raw[row] = 0;
		for (let x = 0; x < width; x += 1) {
			raw[row + 1 + x * 3] = rgb[0];
			raw[row + 2 + x * 3] = rgb[1];
			raw[row + 3 + x * 3] = rgb[2];
		}
	}
	const crcTable = Array.from({ length: 256 }, (_, n) => {
		let c = n;
		for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		return c >>> 0;
	});
	const crc32 = (bytes: Buffer) => {
		let c = 0xffffffff;
		for (const byte of bytes) c = crcTable[(c ^ byte) & 255]! ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type: string, data: Buffer) => {
		const size = Buffer.alloc(4);
		size.writeUInt32BE(data.length);
		const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(crc32(body));
		return Buffer.concat([size, body, crc]);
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

async function measure(rgb: [number, number, number]): Promise<number> {
	const path = join(import.meta.dir, "..", `.luminance-fixture-${rgb.join("-")}.png`);
	await Bun.write(path, solidPng(rgb));
	const value = await medianLuminance(path);
	await Bun.file(path).unlink();
	return value;
}

test("dark and light solids land on opposite sides of the threshold", async () => {
	const dark = await measure([11, 15, 22]);
	const light = await measure([244, 246, 249]);
	expect(dark).toBeLessThanOrEqual(DARK_MAX);
	expect(light).toBeGreaterThanOrEqual(LIGHT_MIN);
	expect(themeLuminanceOk("dark", dark)).toBe(true);
	expect(themeLuminanceOk("light", dark)).toBe(false);
	expect(themeLuminanceOk("light", light)).toBe(true);
	expect(themeLuminanceOk("dark", light)).toBe(false);
});
