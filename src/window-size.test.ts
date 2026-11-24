/** PERCH_WINDOW: exact shape, refusal, clamp, and the one applied log line. */
import { expect, test } from "bun:test";
import {
	parseWindowOverride,
	WINDOW_BASE,
	WINDOW_DEFAULT,
	WINDOW_ENV,
	WINDOW_MIN,
	windowSize,
} from "./window-size.ts";

const BUNDLE = ".app/Contents/MacOS/";

test("the window contract keeps its default and minimum", () => {
	expect(WINDOW_BASE).toEqual({ width: 1440, height: 900 });
	expect(WINDOW_MIN).toEqual({ width: 1024, height: 720 });
	expect(WINDOW_DEFAULT).toEqual({ width: 1440, height: 900 });
	expect(WINDOW_ENV).toBe("PERCH_WINDOW");
});

test("an absolute WxH pair parses, including one above the default", () => {
	expect(parseWindowOverride("1440x1200")).toEqual({ width: 1440, height: 1200 });
	expect(parseWindowOverride("1920x1080")).toEqual({ width: 1920, height: 1080 });
});

test("a malformed, zero, negative or bundle-marked value refuses", () => {
	for (const value of ["1440", "x900", "0x0", "-1x900", "1440x-900", "1.5x900", "1440X900", " 1440x900", "1440x900 ", ""]) {
		expect(parseWindowOverride(value)).toBeUndefined();
	}
	expect(parseWindowOverride(undefined)).toBeUndefined();
	expect(parseWindowOverride("1440x1200", BUNDLE)).toBeUndefined();
	expect(parseWindowOverride("1440", BUNDLE)).toBeUndefined();
});

test("each axis below the minimum clamps to the minimum alone", () => {
	expect(parseWindowOverride("100x100")).toEqual({ width: 1024, height: 720 });
	expect(parseWindowOverride("1440x100")).toEqual({ width: 1440, height: 720 });
	expect(parseWindowOverride("100x1200")).toEqual({ width: 1024, height: 1200 });
	expect(parseWindowOverride(`${WINDOW_MIN.width}x${WINDOW_MIN.height}`)).toEqual(WINDOW_MIN);
});

test("applying an override logs one line; refusing logs none", () => {
	const lines: string[] = [];
	const note = (line: string) => { lines.push(line); };
	expect(windowSize({ value: "1440x1200", note })).toEqual({ width: 1440, height: 1200 });
	expect(lines).toEqual(["PERCH_WINDOW applied: 1440x1200"]);
	lines.length = 0;
	for (const value of ["1440", "x900", "0x0", "-1x900", ""]) {
		expect(windowSize({ value, note })).toEqual(WINDOW_BASE);
	}
	expect(windowSize({ value: "1440x1200", bundleMarker: BUNDLE, note })).toEqual(WINDOW_BASE);
	expect(windowSize({ value: undefined, note })).toEqual(WINDOW_BASE);
	expect(lines).toEqual([]);
});

test("the applied line carries the clamped size, not the raw value", () => {
	const fields: Record<string, unknown>[] = [];
	const note = (_line: string, data?: Record<string, unknown>) => {
		if (data) fields.push(data);
	};
	expect(windowSize({ value: "100x100", note })).toEqual(WINDOW_MIN);
	expect(fields).toEqual([{ width: 1024, height: 720 }]);
});
