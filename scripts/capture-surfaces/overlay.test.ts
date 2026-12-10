/** The seam overlay copies checkout files into the worktree and nothing else. */
import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { overlayWorktree } from "./overlay.ts";

test("only files that exist in the checkout are overlaid", () => {
	const root = mkdtempSync(join(tmpdir(), "perch-overlay-"));
	const repo = join(root, "repo");
	const tree = join(root, "tree");
	mkdirSync(join(repo, "src"), { recursive: true });
	mkdirSync(join(tree, "src"), { recursive: true });
	writeFileSync(join(repo, "main.ts"), "// main");
	writeFileSync(join(repo, "src", "screens.ts"), "// screens");
	try {
		const count = overlayWorktree(repo, tree, "main.ts,src/screens.ts,missing.ts");
		expect(count).toBe(2);
		expect(readFileSync(join(tree, "main.ts"), "utf8")).toBe("// main");
		expect(readFileSync(join(tree, "src", "screens.ts"), "utf8")).toBe("// screens");
		expect(existsSync(join(tree, "missing.ts"))).toBe(false);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("an overlay path that resolves outside the repo is refused", () => {
	const root = mkdtempSync(join(tmpdir(), "perch-overlay-"));
	const repo = join(root, "repo");
	const tree = join(root, "tree");
	mkdirSync(repo);
	mkdirSync(tree);
	writeFileSync(join(root, "escape.ts"), "// escape");
	try {
		expect(() => overlayWorktree(repo, tree, "../escape.ts")).toThrow(
			"overlay path outside the repo: ../escape.ts",
		);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});