/** Shared harness for reading committed preview frames without touching in-flight captures. */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const ROOT = join(import.meta.dir, "..", "..");

/** Paths of committed real frames. HEAD blobs keep the gate stable while captures are in flight. */
export function committedRealFrames(): string[] {
	const out = Bun.spawnSync(
		["git", "ls-files", "docs/design/preview/*-dark-real.png", "docs/design/preview/*-light-real.png"],
		{ cwd: ROOT, stdout: "pipe" },
	);
	if (out.exitCode !== 0) throw new Error("git ls-files failed");
	return new TextDecoder().decode(out.stdout).trim().split("\n").filter(Boolean);
}

/** Extract HEAD blobs into `dir` (from `tempDir`) and return their paths in order. */
export function materialize(frames: string[], dir: string): string[] {
	return frames.map((frame, i) => {
		const blob = Bun.spawnSync(["git", "show", `HEAD:${frame}`], { cwd: ROOT, stdout: "pipe" });
		if (blob.exitCode !== 0) throw new Error(`git show failed: ${frame}`);
		const path = join(dir, `${String(i).padStart(3, "0")}.png`);
		writeFileSync(path, blob.stdout);
		return path;
	});
}

export function tempDir(prefix: string): string {
	return mkdtempSync(join(tmpdir(), prefix));
}

export function cleanDir(dir: string): void {
	rmSync(dir, { recursive: true, force: true });
}
