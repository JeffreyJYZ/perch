import { SURFACES } from "./surfaces.ts";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { landRow, nativeRow } from "./cells-core.ts";
import { printSummary } from "./report.ts";
import { runFailures } from "./run-check.ts";
import type { Row } from "./util.ts";

const REPO = resolve(import.meta.dir, "..", "..");
const CACHE = join(process.env.TMPDIR ?? "/tmp", "perch-cell-frames");
mkdirSync(CACHE, { recursive: true });

const args = process.argv.slice(2);
const only: string[] = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === "--only") only.push(args[++i] ?? "");
	else only.push(args[i]!);
}
const targets = only.length ? SURFACES.filter((s) => only.includes(s.name)) : SURFACES;
if (!targets.length) {
	console.error(`unknown surface: ${only.join(", ") || "(none)"}`);
	process.exit(1);
}

const rows: Row[] = [];
const failures: string[] = [];
for (const s of targets) {
	const label = `${s.name}:${s.theme}`;
	const declared = nativeRow(s);
	if (declared) {
		rows.push(declared);
		console.log(`cell ${label} native-panel (no frame)`);
		continue;
	}
	const home = mkdtempSync(join(CACHE, "home-"));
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
		...(s.pickDir ? { PERCH_PICK_DIR: REPO } : {}),
	};
	const spawnArgs = [
		"test",
		"scripts/capture-surfaces/cell.ts",
		"--seconds",
		"60",
		"--config",
		"crust.probe.config.ts",
	];
	const code = await new Promise<number>((resolve) => {
		const p = spawn("crust", spawnArgs, { env, stdio: "inherit" });
		p.on("exit", (c) => resolve(c ?? 1));
		p.on("error", () => resolve(1));
	});
	console.log(`cell ${label} exit=${code}`);
	const clean = () => {
		rmSync(cachePath, { force: true });
		rmSync(home, { recursive: true, force: true });
	};
	if (code !== 0) {
		failures.push(`${label}: cell exited ${code}`);
		clean();
		continue;
	}
	try {
		if (readFileSync(cachePath).length < 1024) throw new Error("cache frame too small");
	} catch (e) {
		failures.push(`${label}: cache frame missing (${String(e)})`);
		clean();
		continue;
	}
	const dest = join(REPO, "docs", "design", "preview", s.out);
	const landed = await landRow(s, cachePath, dest);
	if (landed.failure) {
		failures.push(landed.failure);
		clean();
		continue;
	}
	rows.push(landed.row!);
	clean();
}

failures.push(...runFailures(rows));
const frames = rows.filter((row) => row.hash).length;
const verified = rows.filter((row) => row.dest && row.hash).length;
const code = failures.length ? 1 : 0;
const summary = [
	`surfaces ${targets.length}`,
	`landed ${verified}/${frames} destinations re-read and hash-matched to their source`,
	`exit ${code} (${frames} frames)`,
];
printSummary(rows, failures, summary, code, frames);
process.exit(code);
