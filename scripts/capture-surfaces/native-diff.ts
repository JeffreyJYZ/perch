import { decodePng } from "./luminance-png.ts";

export type DiffResult = {
	changed: number;
	total: number;
	bbox: { x: number; y: number; w: number; h: number } | null;
};

const CHANNEL_THRESHOLD = 8;

export async function diffFrames(baselinePath: string, targetPath: string): Promise<DiffResult> {
	const a = await decodePng(baselinePath);
	const b = await decodePng(targetPath);
	const width = Math.min(a.width, b.width);
	const height = Math.min(a.height, b.height);
	const channels = Math.min(a.channels, b.channels);
	let changed = 0;
	let minX = width, minY = height, maxX = -1, maxY = -1;
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			const ia = y * a.stride + x * a.channels;
			const ib = y * b.stride + x * b.channels;
			let diff = false;
			for (let c = 0; c < channels && c < 3; c += 1) {
				if (Math.abs(a.pixels[ia + c]! - b.pixels[ib + c]!) > CHANNEL_THRESHOLD) {
					diff = true;
					break;
				}
			}
			if (diff) {
				changed += 1;
				if (x < minX) minX = x;
				if (y < minY) minY = y;
				if (x > maxX) maxX = x;
				if (y > maxY) maxY = y;
			}
		}
	}
	const bbox = changed > 0 ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
	return { changed, total: width * height, bbox };
}