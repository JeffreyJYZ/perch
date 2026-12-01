/** The audit's worktree is HEAD, so the seam files must be overlaid or a new screen measures nothing. */
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SEAM_FILES } from "../capture-surfaces/seam.ts";
import { overlayChangedFiles } from "./overlay.ts";

function pair(): { repo: string; worktree: string } {
	const repo = mkdtempSync(join(tmpdir(), "overlay-repo-"));
	const worktree = mkdtempSync(join(tmpdir(), "overlay-tree-"));
	return { repo, worktree };
}

test("the screen seam is overlaid even with no PERCH_AUDIT_OVERLAY", () => {
	const { repo, worktree } = pair();
	try {
		mkdirSync(join(repo, "src"), { recursive: true });
		writeFileSync(join(repo, "src", "screens.ts"), "export const marker = 1;\n");
		const copied = overlayChangedFiles(repo, worktree, "");
		expect(SEAM_FILES).toContain("src/screens.ts");
		expect(copied).toBeGreaterThan(0);
		expect(readFileSync(join(worktree, "src", "screens.ts"), "utf8")).toContain("marker");
	} finally {
		rmSync(repo, { recursive: true, force: true });
		rmSync(worktree, { recursive: true, force: true });
	}
});

test("an overlay path outside the repo is refused", () => {
	const { repo, worktree } = pair();
	try {
		expect(() => overlayChangedFiles(repo, worktree, "../escape.ts")).toThrow(
			"overlay path outside repo/worktree",
		);
	} finally {
		rmSync(repo, { recursive: true, force: true });
		rmSync(worktree, { recursive: true, force: true });
	}
});

test("an absent seam file is skipped rather than throwing", () => {
	const { repo, worktree } = pair();
	try {
		// Nothing exists in the repo, so the runner has no file to copy.
		expect(overlayChangedFiles(repo, worktree, "")).toBe(0);
	} finally {
		rmSync(repo, { recursive: true, force: true });
		rmSync(worktree, { recursive: true, force: true });
	}
});
