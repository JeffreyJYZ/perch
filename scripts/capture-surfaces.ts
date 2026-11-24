/**
 * Shoot every documented surface from one HEAD worktree, with no model call and no
 * focus change: `bun scripts/capture-surfaces.ts`. Frames and worktrees live outside
 * the checkout; only the final PNGs are copied into docs/design/preview/.
 */
import { copyFileSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assertNoActivation, frontmost } from "./capture-surfaces/activation.ts";
import { bootSurface, LAUNCHER, png, type Boot } from "./capture-surfaces/boot.ts";
import { seamEvidence } from "./capture-surfaces/evidence.ts";
import { installMetrics, readMetrics } from "./capture-surfaces/metrics.ts";
import { DISTINCT, SURFACES, type Surface } from "./capture-surfaces/surfaces.ts";
import { leftoversFor, printTable, run, type Row } from "./capture-surfaces/util.ts";

const REPO = resolve(import.meta.dir, "..");
const RUN = `${Date.now()}-${process.pid}`;
const CACHE = join(homedir(), "Library", "Caches", "perch-capture", RUN);
const WORKTREE = join(homedir(), "dev", "worktrees", "perch-crust", `capture-${RUN}`);
const PREVIEW = join(REPO, "docs", "design", "preview");
const slug = (name: string) => name.replace(/\s+/g, "-");

async function screenActions(worktree: string): Promise<(name: string) => string[]> {
	const url = pathToFileURL(join(worktree, "src", "screens.ts")).href;
	const module = (await import(url)) as {
		screenActions: (name: string, worktree: string) => Array<{ action: string }>;
	};
	return (name: string) => module.screenActions(name, worktree).map((item) => item.action);
}

async function shoot(
	surface: Surface,
	worktree: string,
	actions: (name: string) => string[],
): Promise<Row> {
	const parked = surface.screen ? actions(surface.screen) : [];
	const noSeam = Boolean(surface.screen) && parked.length === 0 && !surface.seed;
	const reason = `no-seam: ${surface.noSeam ?? `screenActions("${surface.screen}") parks no action`}`;
	if (noSeam && !surface.welcome) {
		return { surface: surface.name, path: "—", bytes: "—", dims: "—", evidence: reason };
	}
	const name = slug(surface.name);
	const home = join(CACHE, "home", name);
	const frames = join(home, "Library", "Caches", "perch-capture");
	mkdirSync(frames, { recursive: true });
	const frame = join(frames, `${name}.png`);
	const env: Record<string, string> = {};
	if (surface.screen) env.PERCH_SCREEN = surface.screen;
	if (surface.seed) env.PERCH_SEED_SESSION = surface.seed;
	const boot: Boot = await bootSurface({
		launcher: join(CACHE, "launcher.ts"),
		log: join(CACHE, "logs", `${name}.log`),
		pidFile: join(CACHE, "logs", `${name}.launcher.pid`),
		childFile: join(CACHE, "logs", `${name}.crust.pid`),
		home,
		worktree,
		frame,
		env,
		captureMs: surface.captureMs,
	});
	const alive = await boot.close();
	const shot = await png(frame);
	const metrics = readMetrics(boot.logText);
	const seam = surface.seed ? ["session.select", ...parked] : parked;
	let evidence = seamEvidence(boot, seam, surface.seed, shot ? frame : undefined);
	if (alive.length) evidence += ` | PROCESS LEFT: ${alive.join(", ")}`;
	const activation =
		boot.focusChanged || boot.logText.includes("needs-activation")
			? "needs-activation: capture would take focus"
			: "";
	if (activation) {
		return {
			surface: surface.name,
			path: "—",
			bytes: "—",
			dims: "—",
			evidence: activation,
		};
	}
	if (!shot) {
		return {
			surface: surface.name,
			path: "—",
			bytes: "—",
			dims: "—",
			evidence: `${noSeam ? `${reason} | ` : ""}${evidence || "no frame; no seam lines"}`,
		};
	}
	copyFileSync(frame, join(PREVIEW, surface.out));
	return {
		surface: surface.name,
		path: `docs/design/preview/${surface.out}`,
		bytes: String(Bun.file(frame).size),
		dims: `${shot.width}x${shot.height}`,
		evidence: `${noSeam ? `${reason} | ` : ""}${evidence}`,
		hash: shot.hash,
		metrics,
	};
}

async function main(): Promise<number> {
	mkdirSync(CACHE, { recursive: true });
	mkdirSync(join(CACHE, "logs"), { recursive: true });
	mkdirSync(dirname(WORKTREE), { recursive: true });
	writeFileSync(join(CACHE, "launcher.ts"), LAUNCHER, { mode: 0o700 });
	const configUrl = pathToFileURL(join(REPO, "crust.probe.config.ts")).href;
	const config = (await import(configUrl)).default as Parameters<typeof assertNoActivation>[0];
	assertNoActivation(config);
	const head = await run("git", ["-C", REPO, "rev-parse", "--short", "HEAD"]);
	await run("git", ["-C", REPO, "worktree", "add", "--detach", WORKTREE, "HEAD"]);
	symlinkSync(join(REPO, "node_modules"), join(WORKTREE, "node_modules"), "dir");
	installMetrics(WORKTREE);
	const actions = await screenActions(WORKTREE);
	const focusStart = await frontmost();
	const failures: string[] = [];
	const rows: Row[] = [];
	try {
		for (const surface of SURFACES) {
			const row = await shoot(surface, WORKTREE, actions);
			rows.push(row);
			if (row.path === "—" && !row.evidence.startsWith("no-seam:")) {
				failures.push(
					`${row.surface}: ${row.evidence.startsWith("needs-activation") ? "needs-activation" : "no frame"}`,
				);
			}
		}
	} finally {
		const alive = await leftoversFor(WORKTREE);
		for (const pid of alive) {
			try {
				process.kill(Number(pid), "SIGKILL");
			} catch {}
		}
		if (alive.length) failures.push(`worktree processes left: ${alive.join(", ")}`);
		await run("git", ["-C", REPO, "worktree", "remove", "--force", WORKTREE]);
	}
	const focusEnd = await frontmost();
	if (focusStart !== focusEnd) failures.push(`focus changed: ${focusStart} -> ${focusEnd}`);
	const a = rows.find((row) => row.surface === "transcript");
	const b = rows.find((row) => row.surface === "transcript-bottom");
	if (a?.metrics && b?.metrics && a.metrics.scrollHeight <= a.metrics.clientHeight) {
		const note = `fits-viewport (scrollHeight=${a.metrics.scrollHeight} clientHeight=${a.metrics.clientHeight})`;
		if (a) a.evidence += ` | ${note}`;
		if (b) b.evidence += ` | ${note}`;
	} else {
		for (let i = 0; i < rows.length; i += 1) {
			for (let j = i + 1; j < rows.length; j += 1) {
				if (!DISTINCT.includes(rows[i].surface) || !DISTINCT.includes(rows[j].surface)) continue;
				if (rows[i].hash && rows[i].hash === rows[j].hash) {
					failures.push(`${rows[i].surface} and ${rows[j].surface} byte-identical`);
				}
			}
		}
	}
	printTable(rows);
	for (const failure of failures) console.error(`FAIL ${failure}`);
	console.log(
		`focus changed: ${focusStart === focusEnd ? "no" : `yes (${focusStart} -> ${focusEnd})`}`,
	);
	console.log(`exit ${failures.length ? 1 : 0} (${rows.filter((row) => row.hash).length} frames)`);
	return failures.length ? 1 : 0;
}

const code = await main();
process.exit(code);
