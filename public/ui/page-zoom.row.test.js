// The Appearance row the controller paints: hint wording from the real bindings, the
// Reset button's own class, the read-only value, and the row's CSS shape.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ZOOM_CHORDS, ZOOM_DEFAULT, zoomHintText } from "./page-zoom.js";
import { DEFAULT_CHORDS } from "./keymap-catalog.js";
import { formatChord } from "./keymap-glyphs.js";
import { harness } from "./page-zoom.harness.js";

test("zoom row separates value and action by one token gap, neither full-width", () => {
	const css = readFileSync(new URL("./settings-appearance.css", import.meta.url), "utf8");
	const rule = (selector) => {
		const at = css.indexOf(`${selector} {`);
		expect(at).toBeGreaterThanOrEqual(0);
		return css.slice(at, css.indexOf("}", at) + 1);
	};
	const row = rule("#settings .settings .appearance-rail-row[data-page-zoom-row]");
	const value = rule("#settings .settings .appearance-rail-row[data-page-zoom-row] > [data-page-zoom-value]");
	const action = rule("#settings .settings .appearance-rail-row[data-page-zoom-row] > .appearance-zoom-reset");
	expect(row).toContain("gap: var(--p-space-3)");
	expect(value).toContain("margin-inline-start: auto");
	expect(action).toContain("width: auto");
	expect(action).toContain("min-width: var(--p-row-md)");
	expect(`${value}${action}`).not.toContain("width: 100%");
});

test("the zoom hint is built from the real bindings, not a sentence", () => {
	const h = harness();
	const hint = h.appearance.children[0].children[1];
	expect(hint.getAttribute("data-page-zoom-hint")).toBe("");
	expect(hint.className).toContain("field-hint");
	expect(hint.textContent).toBe(zoomHintText());
	expect(hint.textContent).toContain(formatChord(ZOOM_CHORDS.in));
	expect(hint.textContent).toContain(formatChord(ZOOM_CHORDS.out));
	// Reset's chord must come from the catalog, so a rebind of zoomReset changes the glyph.
	expect(ZOOM_CHORDS.reset).toBe(DEFAULT_CHORDS.zoomReset);
	expect(hint.textContent).toContain(formatChord(DEFAULT_CHORDS.zoomReset));
});

test("Reset owns its class and never borrows the rail-arrow one", () => {
	const h = harness();
	const button = h.appearance.children[0].children[3];
	expect(button.className).toBe("appearance-zoom-reset");
	expect(button.className).not.toContain("appearance-rail-move");
	const css = readFileSync(new URL("./settings-appearance.css", import.meta.url), "utf8");
	expect(css).toContain(
		"#settings .settings .appearance-rail-row[data-page-zoom-row] > .appearance-zoom-reset",
	);
	// The rail stylesheet paints only the rail's own arrows, never the Reset button.
	const railRule = css.slice(
		css.indexOf(".appearance-rail-row[data-rail-tab] .appearance-rail-move"),
		css.indexOf("}", css.indexOf(".appearance-rail-row[data-rail-tab] .appearance-rail-move")),
	);
	expect(railRule).not.toContain("appearance-zoom-reset");
});

test("Appearance holds a read-only value with a Reset button", () => {
	const h = harness();
	const row = h.appearance.children[0];
	expect(row.getAttribute("data-page-zoom-row")).toBe("");
	expect(row.children.map((kid) => kid.textContent)).toEqual([
		"Page zoom",
		zoomHintText(),
		"100%",
		"Reset",
	]);
	h.zoom.step(1);
	expect(row.children[2].textContent).toBe("110%");
	row.children[3].fire("click");
	expect(h.zoom.get()).toBe(ZOOM_DEFAULT);
	expect(row.children[2].textContent).toBe("100%");
});
