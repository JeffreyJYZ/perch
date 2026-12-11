/** Optional working-tree overlay for uncommitted surface fixes, like capture-surfaces. */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { SEAM_FILES } from "../capture-surfaces/seam.ts";

/**
 * The seam files are always overlaid: a screen added to `src/screens.ts` parks
 * nothing in a HEAD worktree, so the audit would measure a surface it never
 * opened and report that as clean. `PERCH_AUDIT_OVERLAY` adds more paths.
 */
export function overlayChangedFiles(repo: string, worktree: string, spec = process.env.PERCH_AUDIT_OVERLAY ?? ""): number {
	const extra = spec.split(",").map((item) => item.trim()).filter(Boolean);
	const listed = [...new Set([...SEAM_FILES, ...extra])];
	// Every listed path is guarded before anything is touched: an escape is a
	// programming error, not a file that happens to be absent.
	for (const file of listed) assertInside(repo, worktree, file);
	let copied = 0;
	for (const file of listed) {
		const sourceFile = file === "crust.config.ts" ? "crust.probe.config.ts" : file;
		const from = resolve(repo, sourceFile);
		if (!existsSync(from)) continue;
		const to = resolve(worktree, file);
		mkdirSync(dirname(to), { recursive: true });
		copyFileSync(from, to);
		copied += 1;
	}
	return copied;
}

/** Refuse any path that would resolve outside the repo or the worktree. */
export function assertInside(repo: string, worktree: string, file: string): void {
	const from = resolve(repo, file);
	const to = resolve(worktree, file);
	if (!from.startsWith(repo + sep) || !to.startsWith(worktree + sep))
		throw new Error(`overlay path outside repo/worktree: ${file}`);
}
