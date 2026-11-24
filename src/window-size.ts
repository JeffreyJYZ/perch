/**
 * One source for the window contract. crust.config.ts creates the window from it;
 * main.ts reports the same values at boot so the two cannot drift.
 *
 * `PERCH_WINDOW=WxH` is a dev-only boot override: absolute positive integers only,
 * clamped per axis to the minimum, refused the moment the process is a built bundle.
 */
import { builtBundleMarker } from "./bundle.ts";
import { log } from "./log.ts";

export interface WindowSize {
	width: number;
	height: number;
}

export const WINDOW_BASE = Object.freeze({ width: 1440, height: 900 });
export const WINDOW_MIN = Object.freeze({ width: 1024, height: 720 });
export const WINDOW_ENV = "PERCH_WINDOW";

export type WindowNote = (line: string, fields?: Record<string, unknown>) => void;
export type WindowEnvOptions = {
	value?: string;
	bundleMarker?: string;
	note?: WindowNote;
};

/**
 * Parse one override. No sign, no decimal, no space, no zero: `1440x1200` is the shape.
 * A size below the minimum on either axis is clamped on that axis, not refused.
 * A bundle marker refuses before any parse, so a shipped app cannot be resized this way.
 */
export function parseWindowOverride(
	value: string | undefined,
	bundleMarker?: string,
): WindowSize | undefined {
	if (!value || bundleMarker) return undefined;
	const match = /^(\d+)x(\d+)$/.exec(value);
	if (!match) return undefined;
	const width = Number(match[1]);
	const height = Number(match[2]);
	if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)) return undefined;
	if (width < 1 || height < 1) return undefined;
	return {
		width: Math.max(WINDOW_MIN.width, width),
		height: Math.max(WINDOW_MIN.height, height),
	};
}

/**
 * The one boot decision. Applies a valid override after one log line; a refused value
 * logs nothing and falls back to the base. Tests inject value/marker/note; production
 * reads the live env and the process path, so the config and the boot log agree.
 */
export function windowSize(options: WindowEnvOptions = {}): WindowSize {
	const note: WindowNote = options.note ?? ((line, fields) => log.info(line, fields));
	const value = options.value ?? process.env[WINDOW_ENV];
	const marker = options.bundleMarker ?? builtBundleMarker();
	const chosen = parseWindowOverride(value, marker);
	if (!chosen) return WINDOW_BASE;
	note(`${WINDOW_ENV} applied: ${chosen.width}x${chosen.height}`, {
		width: chosen.width,
		height: chosen.height,
	});
	return chosen;
}

/** The size every consumer reads. Unset env keeps the base 1440x900. */
export const WINDOW_DEFAULT: WindowSize = Object.freeze(windowSize());
