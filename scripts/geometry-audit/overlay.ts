/** Optional working-tree overlay for uncommitted surface fixes, like capture-surfaces. */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";

export function overlayChangedFiles(repo: string, worktree: string, spec = process.env.PERCH_AUDIT_OVERLAY ?? ""): number {
	const files = spec.split(",").map((item) => item.trim()).filter(Boolean);
	for (const file of files) {
		const from = resolve(repo, file);
		const to = resolve(worktree, file);
		if (!from.startsWith(repo + sep) || !to.startsWith(worktree + sep))
			throw new Error(`overlay path outside repo/worktree: ${file}`);
		mkdirSync(dirname(to), { recursive: true });
		copyFileSync(from, to);
	}
	return files.length;
}
