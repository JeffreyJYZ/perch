// One presentation for a bound chord: macOS keycaps, the key uppercased, and no "+"
// between them. The stored grammar stays in keymap-catalog; only the glyphs live here,
// so the palette and the cheat sheet can never disagree about how one binding reads.

/** Apple's canonical drawing order: ⌃⌥⇧⌘, whatever order the chord was saved in. */
export const MODIFIER_ORDER = Object.freeze(["ctrl", "alt", "shift", "mod"]);

const GLYPH = Object.freeze({
	ctrl: "⌃",
	control: "⌃",
	alt: "⌥",
	option: "⌥",
	shift: "⇧",
	mod: "⌘",
	cmd: "⌘",
	command: "⌘",
	meta: "⌘",
});

/** Named keys keep their keycap; every other key is uppercased as written. */
const NAMED = Object.freeze({
	up: "↑",
	down: "↓",
	left: "←",
	right: "→",
	enter: "↩",
	tab: "⇥",
	escape: "⎋",
	space: "Space",
});

const ALIAS = Object.freeze({ control: "ctrl", option: "alt", cmd: "mod", command: "mod", meta: "mod" });

/** `mod+shift+r` → `⌘⇧R`; an unbound chord is the empty string, never "unbound". */
export function formatChord(value) {
	const text = String(value ?? "").trim().toLowerCase();
	if (!text) return "";
	const parts = text.split("+").map((part) => part.trim()).filter(Boolean);
	if (parts.length === 0) return "";
	const key = parts.pop();
	const held = new Set(parts.map((part) => ALIAS[part] ?? part));
	const glyphs = MODIFIER_ORDER.filter((mod) => held.has(mod)).map((mod) => GLYPH[mod]).join("");
	return `${glyphs}${NAMED[key] ?? key.toUpperCase()}`;
}
