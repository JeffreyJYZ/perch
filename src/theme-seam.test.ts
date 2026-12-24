import { expect, test } from "bun:test";
import {
	installThemeBoot,
	themeBootScript,
	themeFromEnv,
	THEME_ENV,
} from "./theme-seam.ts";

function rig(options: { env?: string; bundleMarker?: string; stored?: string } = {}) {
	const writes: Array<{ path: string; contents: string }> = [];
	const notes: Array<{ level: "info" | "warn"; line: string }> = [];
	const result = installThemeBoot({
		...options,
		path: "/tmp/theme-boot.js",
		write: (path, contents) => writes.push({ path, contents }),
		note: (level, line) => notes.push({ level, line }),
	});
	return { result, writes, notes };
}

test("PERCH_THEME parses only the two literal theme names", () => {
	expect(themeFromEnv("light")).toEqual({ theme: "light" });
	expect(themeFromEnv("dark")).toEqual({ theme: "dark" });
	expect(themeFromEnv(undefined)).toEqual({});
});

test("anything else is refused with a reason", () => {
	for (const bad of ["Light", "sepia", "", " light", "light ", "1"]) {
		const decision = themeFromEnv(bad);
		expect(decision.theme).toBeUndefined();
		expect(decision.refusal).toContain(THEME_ENV);
	}
});

test("a bundle marker refuses even a valid theme", () => {
	const decision = themeFromEnv("light", ".app/Contents/MacOS/");
	expect(decision.theme).toBeUndefined();
	expect(decision.refusal).toContain("dev-only");
});

test("the boot script sets data-theme before any stylesheet runs", () => {
	expect(themeBootScript("light")).toBe(
		'document.documentElement.setAttribute("data-theme", "light");\n',
	);
	expect(themeBootScript("dark")).toContain('"dark"');
});

test("no override writes the stored preference before first paint", () => {
	const { result, writes, notes } = rig({ stored: "light" });
	expect(result).toEqual({ applied: "light" });
	expect(writes).toEqual([
		{ path: "/tmp/theme-boot.js", contents: themeBootScript("light") },
	]);
	expect(notes).toEqual([{ level: "info", line: "theme boot light (stored)" }]);
});

test("a valid override wins over the stored preference", () => {
	const { result, writes } = rig({ env: "dark", stored: "light" });
	expect(result).toEqual({ theme: "dark", applied: "dark" });
	expect(writes[0]?.contents).toBe(themeBootScript("dark"));
});

test("a refusal writes nothing, in dev or in a bundle", () => {
	const bad = rig({ env: "sepia" });
	expect(bad.result.applied).toBeUndefined();
	expect(bad.writes).toEqual([]);
	expect(bad.notes[0]?.level).toBe("warn");
	const bundled = rig({ env: "light", bundleMarker: ".app/Contents/MacOS/" });
	expect(bundled.writes).toEqual([]);
	expect(bundled.notes[0]?.line).toContain("dev-only");
});

test("a malformed stored preference falls back to dark", () => {
	const { result, writes } = rig({ stored: "sepia" });
	expect(result.applied).toBe("dark");
	expect(writes[0]?.contents).toBe(themeBootScript("dark"));
});

test("the boot-frame probe spec rides only in the dev blocking script", () => {
	const spec = "120|/tmp/frame.png";
	expect(themeBootScript("dark")).not.toContain("data-boot-frame");
	expect(themeBootScript("dark", undefined, spec)).toContain(
		`setAttribute("data-boot-frame", ${JSON.stringify(spec)})`,
	);
	const bundled = rig({ env: "dark", bundleMarker: ".app/Contents/MacOS/" });
	expect(bundled.writes).toEqual([]);
});
