/** Batch runner: one theme's surfaces, measured as a unit for the capture matrix. */
import { SURFACES } from "./surfaces.ts";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { nativeRow, landRow } from "./cells-core.ts";
import { printSummary } from "./report.ts";

import type { Row } from "./util.ts";

const REPO = resolve(import.meta.dir, "..", "..");
const CACHE = join(process.env.TMPDIR ?? "/tmp", "perch-cell-frames");

export type BatchResult = { theme: string; elapsedMs: number; surfaces: number; rows: Row[]; failures: string[] };

export async function runBatch(theme: string, names: string[]): Promise<BatchResult> {
	mkdirSync(CACHE, { recursive: true });
	const targets = SURFACES.filter((s) => s.theme === theme && (names.length === 0 || names.includes(s.name)));
	const rows: Row[] = [];
	const failures: string[] = [];
	const start = Date.now();
	for (const s of targets) {
		const label = `${s.name}:${s.theme}`;
		const declared = nativeRow(s);
		if (declared) {
			rows.push(declared);
			continue;
		}
		// A seeded skill's row prints its discovery root, which contains HOME. A random
		// temp HOME makes two captures of the same frame differ, so seeded rows get a
		// stable path; every other surface keeps its own throwaway HOME.
		const home = s.seedSkills
			? join(CACHE, `home-${s.seedSkills}-${s.theme}`)
			: mkdtempSync(join(CACHE, "home-"));
		if (s.seedSkills) rmSync(home, { recursive: true, force: true });
		const frameDir = join(home, "Library", "Caches", "perch-capture");
		mkdirSync(frameDir, { recursive: true });
		const cachePath = join(frameDir, `${s.name.replace(/\s+/g, "-")}-${s.theme}.png`);
		const env = {
			...process.env,
			HOME: home,
			PERCH_CELL: label,
			PERCH_FRAME_CACHE: cachePath,
			PERCH_CAPTURE: cachePath,
			PERCH_CAPTURE_MS: String(s.captureMs),
			PERCH_SCREEN: s.screen ?? (s.name.startsWith("browser-dock") ? "browser" : ""),
			PERCH_THEME: s.theme,
			PERCH_ACCENT: s.accent ?? "green",
			...(s.seed ? { PERCH_SEED_SESSION: s.seed } : {}),
			...(s.seedReview ? { PERCH_SEED_REVIEW: s.seedReview } : {}),
			...(s.seedModels ? { PERCH_SEED_MODELS: s.seedModels } : {}),
			...(s.seedSettings ? { PERCH_SEED_SETTINGS: s.seedSettings } : {}),
			...(s.seedSnippets ? { PERCH_SEED_SNIPPETS: s.seedSnippets } : {}),
			...(s.seedNotes ? { PERCH_SEED_NOTES: s.seedNotes } : {}),
			...(s.seedSkills ? { PERCH_SEED_SKILLS: s.seedSkills } : {}),
			...(s.pickDir ? { PERCH_PICK_DIR: REPO } : {}),
			...(s.ready ? { PERCH_CAPTURE_READY: s.ready } : {}),
			...(s.readyBudgetMs ? { PERCH_CAPTURE_READY_MS: String(s.readyBudgetMs) } : {}),
			...(s.browserUrl ? { PERCH_BROWSER_URL: s.browserUrl } : {}),
		};
		// A long-readiness surface outlives the cell's usual minute, so size the run from
		// its own delays; every other surface keeps the same 60s ceiling it always had.
		const seconds = s.readyBudgetMs
			? String(Math.ceil((s.captureMs + s.readyBudgetMs + 15000) / 1000) + 10)
			: "60";
		const spawnArgs = ["test", "scripts/capture-surfaces/cell.ts", "--seconds", seconds, "--config", "crust.probe.config.ts"];
		const code = await new Promise<number>((resolve) => {
			const p = spawn("crust", spawnArgs, { env, stdio: "inherit" });
			p.on("exit", (c) => resolve(c ?? 1));
			p.on("error", () => resolve(1));
		});
		if (code !== 0) {
			failures.push(`${label}: cell exited ${code}`);
			rmSync(cachePath, { force: true });
			rmSync(home, { recursive: true, force: true });
			continue;
		}
		try {
			if (readFileSync(cachePath).length < 1024) throw new Error("cache frame too small");
		} catch (e) {
			failures.push(`${label}: cache frame missing (${String(e)})`);
			rmSync(cachePath, { force: true });
			rmSync(home, { recursive: true, force: true });
			continue;
		}
		const dest = join(REPO, "docs", "design", "preview", s.out);
		const landed = await landRow(s, cachePath, dest);
		if (landed.failure) {
			failures.push(landed.failure);
			rmSync(cachePath, { force: true });
			rmSync(home, { recursive: true, force: true });
			continue;
		}
		rows.push(landed.row!);
		rmSync(cachePath, { force: true });
		rmSync(home, { recursive: true, force: true });
	}
	return { theme, elapsedMs: Date.now() - start, surfaces: targets.length, rows, failures };
}