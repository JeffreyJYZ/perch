// One formatter for every chord the page shows: macOS keycaps, fixed modifier order,
// no "+" separators, and the stored grammar still deciding the letters.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { formatChord, MODIFIER_ORDER } from "./keymap-glyphs.js";

test("a two-modifier binding renders Apple's modifier order, then the key", () => {
	expect(formatChord("mod+shift+r")).toBe("⇧⌘R");
	expect(formatChord("mod+t")).toBe("⌘T");
	expect(formatChord("mod+,")).toBe("⌘,");
	expect(formatChord("mod+shift+`")).toBe("⇧⌘`");
});

test("a rebind decides the letters; only the presentation changes", () => {
	expect(formatChord("mod+y")).toBe("⌘Y");
	expect(formatChord("ctrl+alt+left")).toBe("⌃⌥←");
});

test("several modifiers keep one order whatever order they were saved in", () => {
	expect(MODIFIER_ORDER.join("+")).toBe("ctrl+alt+shift+mod");
	expect(formatChord("shift+mod+alt+ctrl+x")).toBe("⌃⌥⇧⌘X");
	expect(formatChord("mod+alt+shift+ctrl+x")).toBe("⌃⌥⇧⌘X");
	expect(formatChord("alt+mod+x")).toBe("⌥⌘X");
});

test("an unbound chord is the empty string, never a glyph or the word unbound", () => {
	expect(formatChord("")).toBe("");
	expect(formatChord(null)).toBe("");
	expect(formatChord("   ")).toBe("");
});

test("the cheat sheet and the palette both call this one formatter", () => {
	const sheet = readFileSync(new URL("./shortcuts-dialog.js", import.meta.url), "utf8");
	const actions = readFileSync(new URL("./palette-actions.js", import.meta.url), "utf8");
	for (const source of [sheet, actions]) {
		expect(source).toContain('from "./keymap-glyphs.js"');
		expect(source).toContain("formatChord(");
		expect(source).not.toMatch(/[⌘⌃⌥⇧]/);
	}
});
