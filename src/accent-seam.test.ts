// PERCH_ACCENT is dev-only, strict and bundle-refused, exactly like PERCH_THEME.
import { expect, test } from "bun:test";
import {
	ACCENT_ENV,
	accentBootScript,
	accentFromEnv,
	resolveAccent,
} from "./accent-seam.ts";
import { installThemeBoot, themeBootScript } from "./theme-seam.ts";

const BUNDLE = ".app/Contents/MacOS/";

test("the env accepts only the five literal preset names", () => {
	for (const name of ["indigo", "teal", "amber", "green", "violet"] as const) {
		expect(accentFromEnv(name)).toEqual({ accent: name });
	}
	expect(accentFromEnv(undefined)).toEqual({});
});

test("anything else is refused with a reason naming the env", () => {
	for (const bad of ["Green", "system", "", " green", "green ", "blue", "1"]) {
		const decision = accentFromEnv(bad);
		expect(decision.accent).toBeUndefined();
		expect(decision.refusal).toContain(ACCENT_ENV);
	}
});

test("a bundle marker refuses even a valid accent", () => {
	const decision = accentFromEnv("green", BUNDLE);
	expect(decision.accent).toBeUndefined();
	expect(decision.refusal).toContain("dev-only");
});

test("the boot script sets data-accent before any stylesheet runs", () => {
	expect(accentBootScript("green")).toBe(
		'document.documentElement.setAttribute("data-accent", "green");\n',
	);
	expect(themeBootScript("dark", "teal")).toBe(
		'document.documentElement.setAttribute("data-theme", "dark");\n' +
			'document.documentElement.setAttribute("data-accent", "teal");\n',
	);
});

test("no override leaves the CSS default alone; a stored preset is applied", () => {
	expect(resolveAccent({ stored: "system" }).applied).toBeUndefined();
	expect(resolveAccent({ stored: "sepia" }).applied).toBeUndefined();
	expect(resolveAccent({ stored: "indigo" }).applied).toBe("indigo");
	expect(resolveAccent({ env: "violet", stored: "indigo" })).toEqual({
		accent: "violet",
		applied: "violet",
	});
});

test("a refused env applies nothing, in dev or in a bundle", () => {
	expect(resolveAccent({ env: "sepia", stored: "indigo" }).refusal).toContain(ACCENT_ENV);
	expect(resolveAccent({ env: "green", stored: "indigo", bundleMarker: BUNDLE }).applied).toBeUndefined();
});

function rig(options: {
	accentEnv?: string;
	storedAccent?: string;
	bundleMarker?: string;
	env?: string;
} = {}) {
	const writes: Array<{ path: string; contents: string }> = [];
	const notes: Array<{ level: "info" | "warn"; line: string }> = [];
	const result = installThemeBoot({
		accentEnv: options.accentEnv,
		storedAccent: options.storedAccent,
		bundleMarker: options.bundleMarker,
		env: "env" in options ? options.env : "dark",
		stored: "dark",
		path: "/tmp/theme-boot.js",
		write: (path, contents) => writes.push({ path, contents }),
		note: (level, line) => notes.push({ level, line }),
	});
	return { result, writes, notes };
}

test("install writes both attributes in one script and reports the source of each", () => {
	const { result, writes, notes } = rig({ accentEnv: "amber", storedAccent: "teal" });
	expect(result).toEqual({ theme: "dark", applied: "dark", accent: "amber", appliedAccent: "amber" });
	expect(writes[0]?.contents).toBe(themeBootScript("dark", "amber"));
	expect(notes).toContainEqual({ level: "info", line: "accent boot amber (env)" });
});

test("a refused accent keeps the theme line and writes no accent line", () => {
	const invalid = rig({ accentEnv: "blue", storedAccent: "teal" });
	expect(invalid.result.appliedAccent).toBeUndefined();
	expect(invalid.writes[0]?.contents).toBe(themeBootScript("dark"));
	expect(invalid.notes[0]?.level).toBe("warn");
	// A bundle refuses the whole generated script before either seam can write it.
	const bundled = rig({ accentEnv: "teal", bundleMarker: BUNDLE });
	expect(bundled.writes).toEqual([]);
	expect(accentFromEnv("teal", BUNDLE).refusal).toContain("dev-only");
});

test("a stored accent is written by dev and is absent when no choice exists", () => {
	const stored = rig({ storedAccent: "indigo" });
	expect(stored.writes[0]?.contents).toBe(themeBootScript("dark", "indigo"));
	expect(stored.notes).toContainEqual({ level: "info", line: "accent boot indigo (stored)" });
	expect(rig().writes[0]?.contents).toBe(themeBootScript("dark"));
});
