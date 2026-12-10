/**
 * Prove a frame's theme from pixels, not its filename. The theme surface — an
 * undimmed canvas or a dialog painted on it — carries the theme colour; a modal
 * veil darkens the rest of the window and must not decide the band.
 *
 * `medianLuminanceFull` is the whole-frame reference for the equivalence gate;
 * `themeSurface` reads a fixed 8x8 corner of the undimmed surface. Both use the
 * native downscale in ./luminance-png.ts.
 */
import { decodePng, resampledPng, type Png } from "./luminance-png.ts";

export { decodePng, RESAMPLE_WIDTH } from "./luminance-png.ts";

/** Side of the fixed corner block sampled from the theme surface. */
export const CORNER = 8;

function median(values: number[], path: string): number {
	if (!values.length) throw new Error(`${path}: empty luminance grid`);
	values.sort((a, b) => a - b);
	return Math.round(values[Math.floor(values.length / 2)]!);
}

function sample(png: Png, step: number): number[] {
	const { width, height, channels, stride, pixels } = png;
	const values: number[] = [];
	for (let y = 0; y < height; y += step) {
		for (let x = 0; x < width; x += step) {
			const i = y * stride + x * channels;
			values.push(0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!);
		}
	}
	return values;
}

/** Reference: median of an 8px grid over the whole frame. Kept for equivalence proof. */
export async function medianLuminanceFull(path: string): Promise<number> {
	return median(sample(await decodePng(path), 8), path);
}

/** Whole-frame median of the native-downscaled image. Kept as the pre-fix comparator. */
export async function medianLuminance(path: string): Promise<number> {
	return median(sample(await resampledPng(path), 1), path);
}

/** Both whole-frame readings for a native screenshot, which has no theme band to sample. */
export async function frameStats(path: string): Promise<{ median: number; mean: number }> {
	const values = sample(await resampledPng(path), 1);
	return { median: median(values, path), mean: Math.round(mean(values)) };
}

function cornerValues(png: Png, x0: number, y0: number): number[] {
	const { channels, stride, pixels } = png;
	const values: number[] = [];
	for (let y = y0; y < y0 + CORNER; y += 1) {
		for (let x = x0; x < x0 + CORNER; x += 1) {
			const i = y * stride + x * channels;
			values.push(0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!);
		}
	}
	return values;
}

function mean(values: number[]): number {
	return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Brightest luminance shared by at least 1% of pixels: the undimmed theme surface. */
function surfaceLevel(values: number[]): number {
	const hist = new Array<number>(256).fill(0);
	for (const value of values) hist[Math.round(value)]! += 1;
	for (let level = 255; level >= 0; level -= 1) {
		let population = 0;
		for (let bucket = Math.max(0, level - 2); bucket <= Math.min(255, level + 2); bucket += 1)
			population += hist[bucket]!;
		if (population < values.length * 0.01) continue;
		let peak = level, peakCount = hist[level]!; // resampling leaves thin edge shades
		for (let bucket = Math.max(0, level - 12); bucket <= Math.min(255, level + 12); bucket += 1) {
			if (hist[bucket]! > peakCount) {
				peak = bucket;
				peakCount = hist[bucket]!;
			}
		}
		return peak;
	}
	return 0;
}

export type ThemeSurface = { median: number; mean: number };

/**
 * Pick the region that actually carries the theme. Window corners are the
 * canvas when they are in band — cards, buttons and title bars in the middle
 * are not canvas. Under a modal scrim the corners fall out of band, so switch
 * to the dialog's own undimmed 8x8 corner (nothing covers it).
 */
export async function themeSurface(path: string, theme: "light" | "dark"): Promise<ThemeSurface> {
	const png = await resampledPng(path);
	const level = surfaceLevel(sample(png, 1));
	const { width, height } = png;
	const xs = [0, width - CORNER], ys = [0, height - CORNER];
	const corners = ys.flatMap((y) => xs.map((x) => cornerValues(png, x, y)));
	const window: ThemeSurface = {
		median: median(corners.map((values) => median([...values], path)), path),
		mean: Math.round(mean(corners.map(mean))),
	};
	if (themeLuminanceOk(theme, window.median) && themeLuminanceOk(theme, window.mean))
		return window;
	for (let y = 0; y + CORNER <= height; y += 1) {
		for (let x = 0; x + CORNER <= width; x += 1) {
			const values = cornerValues(png, x, y);
			const mid = median([...values], path);
			if (Math.abs(mid - level) <= 3)
				return { median: mid, mean: Math.round(mean(values)) };
		}
	}
	return window;
}

/** Measured bands: dark <= 23, light >= 111. Margins cover both buttons and veils. */
export const DARK_MAX = 60;
export const LIGHT_MIN = 80;

export function themeLuminanceOk(theme: "light" | "dark", luminance: number): boolean {
	return theme === "light" ? luminance >= LIGHT_MIN : luminance <= DARK_MAX;
}

/** Both readings from the corner block must agree with the labelled theme. */
export function themeSurfaceOk(theme: "light" | "dark", surface: ThemeSurface): boolean {
	return themeLuminanceOk(theme, surface.median) && themeLuminanceOk(theme, surface.mean);
}
