/** Pixel facts for one boot frame: theme samples, colour count and the two fixed edges. */
import { decodePng } from "../capture-surfaces/luminance.ts";

export type Sample = {
	name: string;
	rail: string;
	canvas: string;
	composer: string;
	colors: number;
	/** Left edge of the main column, in page pixels; 526 on a 1440-wide Retina frame. */
	railEdge: number;
	/** Composer's distance from the bottom edge, invariant to a 2 px window resize. */
	composerBottom: number;
};

/** Read the decoded PNG once: samples, distinct-colour count, rail edge, composer edge. */
export async function sampleAt(path: string): Promise<Sample> {
	const { width, height, channels, stride, pixels } = await decodePng(path);
	const rgb = (x: number, y: number) => {
		const i = Math.min(height - 1, y) * stride + Math.min(width - 1, x) * channels;
		return [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
	};
	const at = (x: number, y: number) => rgb(x, y).join(",");
	const different = (a: number[], b: number[]) =>
		Math.max(...a.map((value, index) => Math.abs(value - b[index]!))) > 12;
	const colors = new Set<string>();
	for (let y = 0; y < height; y += 16)
		for (let x = 0; x < width; x += 16) colors.add(at(x, y));
	const railY = Math.round(height * 0.7);
	const railColour = rgb(20, railY);
	let railEdge = -1;
	for (let x = 1; x < width; x += 1) {
		if (different(rgb(x, railY), railColour)) {
			railEdge = x;
			break;
		}
	}
	const composerX = Math.round(width * 0.1);
	const composerColour = rgb(composerX, height - 8);
	let composerTop = -1;
	for (let y = height - 9; y >= 0; y -= 1) {
		if (different(rgb(composerX, y), composerColour)) {
			composerTop = y;
			break;
		}
	}
	return {
		name: path.split("/").pop() ?? "",
		rail: at(Math.round(width * 0.1), Math.round(height * 0.5)),
		canvas: at(Math.round(width * 0.5), Math.round(height * 0.45)),
		composer: at(Math.round(width * 0.5), height - 24),
		colors: colors.size,
		railEdge,
		composerBottom: height - composerTop,
	};
}
