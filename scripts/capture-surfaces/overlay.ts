/**
 * The seam overlay: copy the checkout's seam files into the disposable worktree so an
 * uncommitted screen→action mapping is framed instead of HEAD's. Nothing is written
 * back to the checkout, and every copied file already exists in the repo.
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { SEAM_FILES } from "./seam.ts";

/** Overlay `SEAM_FILES` plus `extraText` (comma-separated) and return the count. */
export function overlayWorktree(
	repo: string,
	worktree: string,
	extraText = process.env.PERCH_CAPTURE_OVERLAY ?? "",
): number {
	const extra = extraText
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean);
	const overlay = [...new Set([...SEAM_FILES, ...extra])].filter((item) =>
		existsSync(resolve(repo, item)),
	);
	for (const item of overlay) {
		// The worktree's crust.config.ts must be the probe config, not the daily one: crust
		// reads crust.config.ts by default, and the probe policy lives only in the probe file.
		// A straight copy would import itself (the probe file imports the base), so source it
		// from the probe file instead.
		const sourceItem = item === "crust.config.ts" ? "crust.probe.config.ts" : item;
		const from = resolve(repo, sourceItem);
		const to = resolve(worktree, item);
		if (!from.startsWith(`${repo}/`) || !to.startsWith(`${worktree}/`))
			throw new Error(`overlay path outside the repo: ${item}`);
		mkdirSync(dirname(to), { recursive: true });
		copyFileSync(from, to);
	}
	return overlay.length;
}

/** The surface table is read from the worktree, never the checkout's HEAD mapping. */
export async function screenActions(worktree: string): Promise<(name: string) => string[]> {
	const url = pathToFileURL(resolve(worktree, "src", "screens.ts")).href;
	const module = (await import(url)) as {
		screenActions: (name: string, worktree: string) => Array<{ action: string }>;
	};
	return (name: string) => module.screenActions(name, worktree).map((item) => item.action);
}