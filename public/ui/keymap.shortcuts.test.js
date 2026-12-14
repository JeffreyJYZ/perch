// The ? binding and the cheat sheet's grouping both come from the one catalog:
// no guessed chord text and no action hidden from the sheet.
import { expect, test } from "bun:test";
import {
	BINDABLE,
	CATEGORIES,
	DEFAULT_CHORDS,
	chordFromEvent,
} from "./keymap-catalog.js";
import { format, parse, resolve, resolveTable } from "./keymap.js";

const ev = (key, mods = {}) => ({
	key,
	shiftKey: false,
	altKey: false,
	metaKey: false,
	ctrlKey: false,
	...mods,
});

test("the catalog binds shortcuts to mod+/", () => {
	expect(BINDABLE).toContain("shortcuts");
	expect(DEFAULT_CHORDS.shortcuts).toBe("mod+/");
	expect(format(parse(DEFAULT_CHORDS.shortcuts))).toBe("mod+/");
});

test("a real mod+/ press resolves to shortcuts", () => {
	const press = ev("/", { metaKey: true });
	expect(resolve(press)).toBe("shortcuts");
	expect(chordFromEvent(press)).toBe("mod+/");
	expect(resolve(ev("?"))).toBe(null); // a plain ? does not fire
});

test("the binding can be rebound and a taken chord is refused", () => {
	expect(resolve(ev("?", { shiftKey: true }), { shortcuts: "mod+?" })).toBe(null);
	expect(resolveTable({ shortcuts: "mod+?" }).accepted.shortcuts).toBe("mod+?");
	const refusal = resolveTable({ shortcuts: "mod+," }).refusals[0];
	expect(refusal).toContain("shortcuts");
	expect(refusal).toContain("settings");
});

test("every bindable action is in exactly one cheat-sheet category", () => {
	const grouped = CATEGORIES.flatMap((category) => category.actions);
	expect(grouped).toHaveLength(BINDABLE.length);
	expect(new Set(grouped).size).toBe(grouped.length);
	expect([...grouped].sort()).toEqual([...BINDABLE].sort());
});
