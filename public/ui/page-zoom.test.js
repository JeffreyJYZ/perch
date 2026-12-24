// The zoom controller: keyboard chords, wheel gestures, clamping, and the guarantee
// that it writes the page's zoom and nothing else.
import { expect, test } from "bun:test";
import { ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN, clampZoom } from "./page-zoom.js";
import { harness } from "./page-zoom.harness.js";

test("100 → Cmd+= → 110 → Cmd+0 → 100", () => {
	const h = harness();
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
	expect(h.documentElement.style.zoom).toBe("100%");
	h.zoom.step(1);
	expect(h.zoom.get()).toBe(110);
	expect(h.documentElement.style.zoom).toBe("110%");
	h.zoom.reset();
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
	expect(h.documentElement.style.zoom).toBe("100%");
	h.fireKey("=", { metaKey: true });
	expect(h.zoom.get()).toBe(110);
	h.fireKey("0", { metaKey: true });
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
});

test("ctrl+wheel calls preventDefault and zooms up one step", () => {
	const h = harness();
	let prevented = 0;
	h.wheel({ ctrlKey: true, deltaY: -120, preventDefault: () => { prevented++; } });
	expect(h.zoom.get()).toBe(110);
	expect(prevented).toBe(1);
	expect(h.wheelOptions()).toEqual({ passive: false });
});

test("meta+wheel zooms down; a plain wheel does neither", () => {
	const h = harness();
	h.zoom.step(1);
	h.wheel({ metaKey: true, deltaY: 120, preventDefault() {} });
	expect(h.zoom.get()).toBe(100);
	let prevented = 0;
	h.wheel({ deltaY: -120, preventDefault: () => { prevented++; } });
	expect(h.zoom.get()).toBe(100);
	expect(prevented).toBe(0);
});

test("clamping holds at 50 and 200", () => {
	expect(clampZoom(NaN)).toBe(ZOOM_DEFAULT);
	expect(clampZoom(30)).toBe(ZOOM_MIN);
	expect(clampZoom(999)).toBe(ZOOM_MAX);
	const h = harness();
	for (let i = 0; i < 20; i++) h.zoom.step(-1);
	expect(h.zoom.get()).toBe(ZOOM_MIN);
	expect(h.documentElement.style.zoom).toBe("50%");
	for (let i = 0; i < 30; i++) h.zoom.step(1);
	expect(h.zoom.get()).toBe(ZOOM_MAX);
	expect(h.documentElement.style.zoom).toBe("200%");
});

test("page zoom never writes font size or --scale", () => {
	const h = harness();
	h.zoom.step(1);
	expect(h.documentElement.style.fontSize).toBe(undefined);
	expect(h.documentElement.style.getPropertyValue?.("--scale")).toBe(undefined);
});
