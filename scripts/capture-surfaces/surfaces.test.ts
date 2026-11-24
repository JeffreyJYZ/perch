/** The surface table records native panels honestly and keeps the home seam real. */
import { expect, test } from "bun:test";
import { screenActions } from "../../src/screens.ts";
import { DISTINCT, NATIVE_PANEL, SURFACES } from "./surfaces.ts";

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
	expect(SURFACES).toHaveLength(20);
	for (const surface of SURFACES) expect(surface.accent).toBe("green");
});

test("home has a real action seam, not the old welcome-by-default workaround", () => {
	expect(screenActions("home", WORKTREE)).toEqual([{ action: "home.toggle" }]);
	for (const row of SURFACES.filter((surface) => surface.name === "home")) {
		expect(Object.hasOwn(row, "welcome")).toBe(false);
		expect(row.noSeam).toBeUndefined();
	}
});
