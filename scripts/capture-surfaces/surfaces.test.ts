/** The surface table records native panels honestly and covers every real seam. */
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { SECTIONS } from "../../src/screen-sections.ts";
import { screenActions } from "../../src/screens.ts";
import { DISTINCT, NATIVE_PANEL, SURFACES } from "./surfaces.ts";
import { READY_CAPTURE_MS } from "./capture-budget.ts";

const WORKTREE = "/work/perch";

test("preview is a native panel in both themes, never a no-seam row or a fake frame", () => {
	const rows = SURFACES.filter((surface) => surface.name === "preview");
	expect(rows).toHaveLength(2);
	for (const row of rows) {
		expect(row.nativePanel).toContain("native");
		expect(row.nativePanel).toContain("offscreen");
		expect(row.noSeam).toBeUndefined();
		expect(row.seed).toBeUndefined();
		expect(Object.hasOwn(row, "welcome")).toBe(false);
	}
	expect(NATIVE_PANEL).toBe("native-panel:");
	expect(DISTINCT).not.toContain("preview");
});

test("every frame carries the default green accent into the capture seam", () => {
	// 25 app surfaces (two native rows + one chrome companion + one failure row) + 10 settings, per theme.
	expect(SURFACES).toHaveLength(70);
	for (const surface of SURFACES) expect(surface.accent).toBe("green");
});

test("the two native views are screencapture rows, not a native-panel excuse", () => {
	const expected = [
		["preview-panel", "preview"],
		["browser-dock", "browser"],
	] as const;
	for (const [name, mode] of expected) {
		const rows = SURFACES.filter((surface) => surface.name === name);
		expect(rows).toHaveLength(2);
		for (const row of rows) {
			expect(row.nativeCapture).toBe(mode);
			expect(row.nativePanel).toBeUndefined();
			expect(row.screen).toBeUndefined();
			expect(row.out).toBe(`${name}-${row.theme}-real.png`);
		}
	}
	expect(DISTINCT).toContain("preview-panel");
	expect(DISTINCT).toContain("browser-dock-chrome");
	expect(DISTINCT).not.toContain("browser-dock");
});

test("every surface owns a distinct destination name", () => {
	// Two surfaces sharing `out` write one file twice; the second silently replaces the
	// first, so the table shows two rows and the docs tree holds one of them.
	const owners = new Map<string, string[]>();
	for (const surface of SURFACES) {
		owners.set(surface.out, [...(owners.get(surface.out) ?? []), `${surface.name}/${surface.theme}`]);
	}
	const shared = [...owners].filter(([, names]) => names.length > 1);
	expect(shared).toEqual([]);
	expect(owners.size).toBe(SURFACES.length);
});

test("home has a real action seam, not the old welcome-by-default workaround", () => {
	expect(screenActions("home", WORKTREE)).toEqual([{ action: "home.toggle" }]);
	for (const row of SURFACES.filter((surface) => surface.name === "home")) {
		expect(Object.hasOwn(row, "welcome")).toBe(false);
		expect(row.noSeam).toBeUndefined();
	}
});

test("every real screen seam has one row per theme; light/dark/keyboard/queue stay out", () => {
	const source = readFileSync(new URL("../../src/screens.ts", import.meta.url), "utf8");
	const devOnly = new Set(["light", "dark", "keyboard", "queue"]);
	const seams = [...source.matchAll(/case "([a-z-]+)":/g)]
		.map((match) => match[1])
		.filter((name) => !devOnly.has(name) && name !== "session");
	// Settings sections ride one table (src/screen-sections.ts), not a case each.
	const sections = Object.keys(SECTIONS);
	const screens = new Set(
		SURFACES.map((surface) => surface.screen).filter((name): name is string => Boolean(name)),
	);
	expect([...screens].sort()).toEqual([...seams, ...sections, "preview"].sort());
	const transcript = SURFACES.filter((surface) => surface.name === "transcript");
	expect(transcript).toHaveLength(2);
	for (const row of transcript) {
		expect(row.screen).toBeUndefined();
		expect(row.seed).toBe("transcript");
	}
});

test("the eleven new surfaces name their seam and carry a bounded capture delay", () => {
	const expected = [
		["appearance", "appearance", 2500],
		["extensions", "extensions", READY_CAPTURE_MS],
		["about", "about", 2500],
		["search-all", "search-all", 3000],
		["digest", "digest", READY_CAPTURE_MS],
		["snippets", "snippets", READY_CAPTURE_MS],
		["notes", "notes", 3500],
		["quick-open", "quick-open", 3500],
		["pick", "pick", 4000],
		["tabs", "tabs", 3500],
	] as const;
	for (const [name, screen, captureMs] of expected) {
		const rows = SURFACES.filter((surface) => surface.name === name);
		expect(rows).toHaveLength(2);
		for (const row of rows) {
			expect(row.screen).toBe(screen);
			expect(row.captureMs).toBe(captureMs);
			expect(row.out).toBe(`${name}-${row.theme}-real.png`);
		}
	}
});

test("review seeds a deterministic diff instead of borrowing the transcript fixture", () => {
	const rows = SURFACES.filter((surface) => surface.name === "review");
	expect(rows).toHaveLength(2);
	for (const row of rows) {
		expect(row.screen).toBe("review");
		expect(row.seed).toBeUndefined();
		expect(row.seedReview).toBe("diff");
	}
	const batch = readFileSync(new URL("./batch.ts", import.meta.url), "utf8");
	expect(batch).toContain("PERCH_SEED_REVIEW: s.seedReview");
});

test("extensions seeds one skill and no other surface forwards that env", () => {
	const rows = SURFACES.filter((surface) => surface.name === "extensions");
	expect(rows).toHaveLength(2);
	for (const row of rows) {
		expect(row.seedSkills).toBe("capture");
		expect(row.seedReview).toBeUndefined();
	}
	for (const row of SURFACES) {
		if (row.name !== "extensions") expect(row.seedSkills).toBeUndefined();
	}
	const batch = readFileSync(new URL("./batch.ts", import.meta.url), "utf8");
	expect(batch).toContain("PERCH_SEED_SKILLS: s.seedSkills");
	expect(batch).toContain("s.seedSkills\n\t\t\t? join(CACHE");
});

test("seeded rows keep the transcript fixture and only pick resolves a folder", () => {
	const seeded = SURFACES.filter((surface) => surface.seed === "transcript").map(
		(surface) => surface.name,
	);
	expect([...new Set(seeded)].sort()).toEqual(
		["digest", "search-all", "transcript", "transcript-bottom", "worktrees"].sort(),
	);
	for (const row of SURFACES) expect(Boolean(row.pickDir)).toBe(row.name === "pick");
});

test("async-painted surfaces declare a readiness selector, quick-open does not", () => {
	const ready = new Map<string, string>();
	for (const surface of SURFACES) if (surface.ready) ready.set(surface.name, surface.ready);
	expect([...ready.keys()].sort()).toEqual(
		[
			"browser-dock-error", "digest", "extensions", "model", "model picker",
			"mcp-servers", "palette", "review", "snippets", "transcript", "transcript-bottom",
			"worktrees",
		].sort(),
	);
	// quick-open is skipped: its seam types no query, so no file row is painted and the
	// dialog exists before the open command runs. A selector there would be invented.
	expect(ready.has("quick-open")).toBe(false);
	expect(ready.get("review")).toBe("#review-pane .rp-file");
	expect(ready.get("transcript")).toBe(".tr-item");
	const batch = readFileSync(new URL("./batch.ts", import.meta.url), "utf8");
	expect(batch).toContain("PERCH_CAPTURE_READY: s.ready");
});

test("the browser failure surface declares a real URL and a budget past the pane deadline", () => {
	const rows = SURFACES.filter((surface) => surface.name === "browser-dock-error");
	expect(rows).toHaveLength(2);
	for (const row of rows) {
		expect(row.screen).toBe("browser");
		expect(row.out).toBe(`browser-dock-error-${row.theme}-real.png`);
		expect(row.browserUrl).toBe("https://example.com/");
		expect(row.ready).toBe(".browser-error:not(:empty) + .browser-retry:not([hidden])");
		expect(row.captureMs).toBeGreaterThan(30000);
		expect(row.readyBudgetMs).toBeGreaterThan(30000);
	}
	for (const row of SURFACES) {
		if (row.name !== "browser-dock-error") {
			expect(row.readyBudgetMs).toBeUndefined();
			expect(row.browserUrl).toBeUndefined();
		}
	}
	const batch = readFileSync(new URL("./batch.ts", import.meta.url), "utf8");
	expect(batch).toContain("PERCH_CAPTURE_READY_MS: String(s.readyBudgetMs)");
	expect(batch).toContain("PERCH_BROWSER_URL: s.browserUrl");
});
