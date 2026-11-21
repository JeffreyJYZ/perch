// Keymap tests. No browser: a press is a plain event-like object, so these run with bun test.
import { expect, test } from "bun:test";
import { BINDABLE, DEFAULT_CHORDS, format, parse, resolve, resolveTable } from "./keymap.js";

const ev = (key, mods = {}) => ({
	key,
	shiftKey: false,
	altKey: false,
	metaKey: false,
	ctrlKey: false,
	...mods,
});
const cmd = (key, mods = {}) => ev(key, { metaKey: true, ...mods });

test("an empty table leaves every chord as it is today", () => {
	expect(resolve(cmd(","))).toBe("settings");
	expect(resolve(cmd("f"))).toBe("search");
	expect(resolve(ev("f", { ctrlKey: true }))).toBe("search"); // today's handler takes ctrl too
	expect(resolve(cmd("k"))).toBe("palette");
	expect(resolve(ev("Enter"))).toBe("send");
	expect(resolve(ev("Enter", { shiftKey: true }))).toBe(null); // newline stays a newline
	expect(resolve(cmd("n"))).toBe(null); // newSession has no chord today
	expect(resolve(ev("ArrowLeft"))).toBe(null); // a key outside the grammar answers nothing
});

test("a rebound chord is the only one that fires; the old chord is dead", () => {
	const saved = { search: "mod+y" };
	expect(resolve(cmd("y"), saved)).toBe("search");
	expect(resolve(cmd("f"), saved)).toBe(null);
	expect(resolve(ev("f", { ctrlKey: true }), saved)).toBe(null);
	expect(resolve(cmd(","), saved)).toBe("settings"); // other defaults untouched
});

test("a chord two actions want is refused with both names and no binding changes", () => {
	const { chords, refusals, accepted } = resolveTable({ search: "mod+k" });
	expect(refusals).toHaveLength(1);
	expect(refusals[0]).toContain("search");
	expect(refusals[0]).toContain("palette");
	expect(refusals[0]).toContain("one key answers one action");
	expect(chords.search).toBe(DEFAULT_CHORDS.search);
	expect(chords.palette).toBe(DEFAULT_CHORDS.palette);
	expect(accepted).toEqual({});
});

test("a chord that cannot be parsed is refused and never applied", () => {
	const { chords, refusals, accepted } = resolveTable({ search: "hyper+f" });
	expect(refusals[0]).toContain("not a chord");
	expect(chords.search).toBe(DEFAULT_CHORDS.search);
	expect(accepted).toEqual({});
});

test("newSession starts unbound and takes a chord when one is saved", () => {
	expect(resolve(cmd("n"))).toBe(null);
	expect(resolve(cmd("n"), { newSession: "mod+n" })).toBe("newSession");
	// the page passes back the resolved view, whose unbound entries are empty strings
	expect(resolve(cmd("k"), { settings: "mod+,", search: "mod+f", palette: "mod+k", newSession: "" })).toBe(
		"palette",
	);
});

test("session navigation joins the same bindable table as search and palette", () => {
	expect(resolve(cmd("]"))).toBe("nextSession");
	expect(resolve(cmd("["))).toBe("previousSession");
	expect(resolve(cmd("]", { shiftKey: true }))).toBe("nextUnread");
	expect(resolve(cmd("b"))).toBe("toggleSidebar");
	const saved = { nextSession: "mod+y", nextUnread: "mod+shift+n" };
	expect(resolve(cmd("]"), saved)).toBe(null); // the replaced default is dead
	expect(resolve(cmd("]", { shiftKey: true }), saved)).toBe(null);
	expect(resolve(cmd("y"), saved)).toBe("nextSession");
	expect(resolve(cmd("n", { shiftKey: true }), saved)).toBe("nextUnread");
	expect(resolve(cmd("["), saved)).toBe("previousSession"); // untouched defaults stay
	expect(resolveTable(saved).accepted.nextSession).toBe("mod+y");
});

test("brackets parse and format like any other single key", () => {
	expect(format(parse("mod+]"))).toBe("mod+]");
	expect(format(parse("mod+["))).toBe("mod+[");
	expect(format(parse("mod+shift+]"))).toBe("mod+shift+]");
	expect(resolve(ev("]", { ctrlKey: true }))).toBe("nextSession");
	// a real US keyboard reports } for Shift+] — the stored bracket chord still fires
	expect(resolve(ev("}", { metaKey: true, shiftKey: true }))).toBe("nextUnread");
	expect(resolve(ev("{", { metaKey: true, shiftKey: true }))).toBe("previousUnread"); // Shift+[ folds to the bracket
});

test("send is fixed: a saved chord for it is refused", () => {
	const { refusals, accepted } = resolveTable({ send: "mod+enter" });
	expect(refusals[0]).toContain("send is fixed to Enter");
	expect(accepted).toEqual({});
});

test("one grammar reads a chord the way it writes it", () => {
	for (const text of ["mod+,", "mod+k", "ctrl+c", "mod+shift+k", "alt+enter"]) {
		expect(format(parse(text))).toBe(text);
	}
	expect(format(parse("shift+mod+K"))).toBe("mod+shift+k");
	expect(format(parse("mod+Enter"))).toBe("mod+enter");
});

test("the agent cycle chord is bound once and only cycleMode answers it", () => {
	expect(BINDABLE).toContain("cycleMode");
	expect(DEFAULT_CHORDS.cycleMode).toBe("mod+.");
	expect(format(parse("mod+."))).toBe("mod+.");
	expect(resolve(cmd("."))).toBe("cycleMode");
	const owners = Object.entries(DEFAULT_CHORDS)
		.filter(([, chord]) => chord === "mod+.")
		.map(([action]) => action);
	expect(owners).toEqual(["cycleMode"]);
	const bound = Object.values(DEFAULT_CHORDS).filter(Boolean);
	expect(new Set(bound).size).toBe(bound.length); // no two actions share a default chord
	const refusal = resolveTable({ search: "mod+." }).refusals[0];
	expect(refusal).toContain("search");
	expect(refusal).toContain("cycleMode");
});

test("text that is not a chord is refused in words", () => {
	expect(() => parse("")).toThrow("not empty");
	expect(() => parse("k")).toThrow("holds a modifier");
	expect(() => parse("hyper+k")).toThrow("not a modifier");
	expect(() => parse("mod+")).toThrow("not one key");
	expect(() => parse("mod+shift+shift+k")).toThrow("twice");
});
