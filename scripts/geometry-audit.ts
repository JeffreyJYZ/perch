/**
 * Measure polish instead of judging it. Boots every documented surface offscreen,
 * reads the `PERCH_GEOMETRY=1` dump from the app log, and writes a baseline report.
 * No focus change, no OS input: `bun scripts/geometry-audit.ts`.
 */
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assertNoActivation, frontmost } from "./capture-surfaces/activation.ts";
import { bootSurface, LAUNCHER, waitForLog } from "./capture-surfaces/boot.ts";
import { CaptureLock } from "./capture-surfaces/lock.ts";
import { RuntimeGuard, systemProcesses } from "./capture-surfaces/processes.ts";
import { dryReport } from "./geometry-audit/dry.ts";
import { NATIVE_PANEL, SURFACES } from "./capture-surfaces/surfaces.ts";
import { run } from "./capture-surfaces/util.ts";
import { scrollOverflowCount } from "./geometry-audit/clipping.ts";
import { dumpCount, parseDump, partitionRows, type Violation } from "./geometry-audit/dump.ts";
import { gridEdgeBefore, layoutRules, spacingMixedCount } from "./geometry-audit/layout.ts";
import { createLock } from "./geometry-audit/lock-seam.ts";
import { computedOffsetCount } from "./geometry-audit/margins.ts";
import { parseOptions } from "./geometry-audit/options.ts";
import { installPump } from "./geometry-audit/pump.ts";
import { renderReport, type SurfaceRun } from "./geometry-audit/report.ts";
import { typeContrastRules, unknownBackgrounds } from "./geometry-audit/type-contrast.ts";

const REPO = resolve(import.meta.dir, "..");
const RUN = `${Date.now()}-${process.pid}`;
const CACHE = join(homedir(), "Library", "Caches", "perch-geometry", RUN);
const WORKTREE = join(homedir(), "dev", "worktrees", "perch-crust", `geometry-${RUN}`);
const REPORT = join(REPO, "docs", "design", "geometry-report.md");
const slug = (name: string): string => name.replace(/\s+/g, "-");
const OPTIONS = (() => {
	try {
		return parseOptions(process.argv, REPORT, process.cwd());
	} catch (error) {
		console.error(String(error instanceof Error ? error.message : error));
		process.exit(2);
		throw error;
	}
})();
/** Pin the audited commit at launch: HEAD can move while a sibling lane commits. */
const COMMIT = process.env.PERCH_AUDIT_COMMIT ?? (await run("git", ["-C", REPO, "rev-parse", "--short", "HEAD"]));

function finding(surface: string, theme: string, rule: string, measured: string, expected: string): Violation {
	return { surface, theme, element: "<probe>", rule, measured, expected };
}

async function runLocked(lock: CaptureLock): Promise<number> {
	if (process.env.PERCH_AUDIT_DRY === "1") return dryReport(OPTIONS, COMMIT);
	mkdirSync(CACHE, { recursive: true });
	mkdirSync(join(CACHE, "logs"), { recursive: true });
	mkdirSync(dirname(WORKTREE), { recursive: true });
	writeFileSync(join(CACHE, "launcher.ts"), LAUNCHER, { mode: 0o700 });
	const configUrl = pathToFileURL(join(REPO, "crust.probe.config.ts")).href;
	const config = (await import(configUrl)).default as Parameters<typeof assertNoActivation>[0];
	assertNoActivation(config);
	// Sibling lanes run their own captures. Scope the baseline to this run's paths, or
	// their processes read as our leak. Every kill still targets only recorded PIDs.
	const ownProcesses = async (): Promise<string> =>
		(await systemProcesses())
			.split("\n")
			.filter((line) => line.includes(WORKTREE) || line.includes(CACHE))
			.join("\n");
	const guard = new RuntimeGuard("geometry audit process leak");
	guard.install(() => lock.release());
	const baseline = await guard.baseline(ownProcesses);
	console.log(`processes in this run: baseline ${baseline}`);
	await run("git", ["-C", REPO, "worktree", "add", "--detach", WORKTREE, COMMIT]);
	symlinkSync(join(REPO, "node_modules"), join(WORKTREE, "node_modules"), "dir");
	installPump(WORKTREE);
	const screensUrl = pathToFileURL(join(WORKTREE, "src", "screens.ts")).href;
	const module = (await import(screensUrl)) as {
		screenActions: (name: string, worktree: string) => Array<{ action: string }>;
	};
	const focusStart = await frontmost();
	const runs: SurfaceRun[] = [];
	const failures: string[] = [];
	try {
		for (const surface of OPTIONS.surfaces) {
			if (surface.nativePanel) {
				runs.push({ surface: surface.name, theme: surface.theme, count: 0, violations: [], evidence: `${NATIVE_PANEL} ${surface.nativePanel}` });
				continue;
			}
			if (surface.screen && module.screenActions(surface.screen, WORKTREE).length === 0 && !surface.seed && surface.name !== "home") {
				runs.push({ surface: surface.name, theme: surface.theme, count: 0, violations: [], evidence: `no-seam: ${surface.screen} parks no action` });
				continue;
			}
			const name = `${slug(surface.name)}-${surface.theme}`;
			const home = join(CACHE, "home", name);
			const frames = join(home, "Library", "Caches", "perch-capture");
			mkdirSync(frames, { recursive: true });
			const frame = join(frames, `${name}.png`);
			const log = join(CACHE, "logs", `${name}.log`);
			const captureMs = Math.max(4000, surface.captureMs);
			const env: Record<string, string> = {
				PERCH_THEME: surface.theme,
				PERCH_GEOMETRY: "1",
				PERCH_GEOMETRY_MS: String(captureMs + 1000),
			};
			if (surface.screen) env.PERCH_SCREEN = surface.screen;
			if (surface.seed) env.PERCH_SEED_SESSION = surface.seed;
			const boot = await bootSurface({
				launcher: join(CACHE, "launcher.ts"),
				log,
				pidFile: join(CACHE, "logs", `${name}.launcher.pid`),
				childFile: join(CACHE, "logs", `${name}.crust.pid`),
				home,
				worktree: WORKTREE,
				frame,
				env,
				captureMs,
				track: (pid) => guard.track(pid),
				trackGroup: (pid) => guard.trackGroup(pid),
			});
			const dumped = await waitForLog(log, "geometry dump ", 60_000);
			const alive = await boot.close();
			const text = await Bun.file(log).text();
			const rows = parseDump(text);
			const reported = dumpCount(text);
			const { kept, ignored } = partitionRows(rows);
			const violations: Violation[] = [];
			if (!dumped || reported === undefined)
				violations.push(finding(surface.name, surface.theme, "harness", "no geometry dump line", "geometry dump <n> elements"));
			if (reported !== undefined && rows.length !== reported)
				violations.push(finding(surface.name, surface.theme, "dump-integrity", `${rows.length} parsed vs ${reported} reported`, "equal counts"));
			if (!boot.frame) violations.push(finding(surface.name, surface.theme, "harness", "no capture frame", "window.capture png"));
			if (alive.length) violations.push(finding(surface.name, surface.theme, "harness", `leftover pids ${alive.join(", ")}`, "no process left"));
			const before = gridEdgeBefore(kept);
			violations.push(...layoutRules(surface.name, surface.theme, kept));
			violations.push(...typeContrastRules(surface.name, surface.theme, kept));
			const unknown = unknownBackgrounds(kept);
			const scrollOverflow = scrollOverflowCount(kept);
			const computedOffset = computedOffsetCount(kept);
			const spacingMixed = spacingMixedCount(kept);
			runs.push({
				surface: surface.name,
				theme: surface.theme,
				count: kept.length,
				dumpCount: reported,
				ignoredA11y: ignored,
				gridEdgeBefore: before,
				gridEdgeAfter: violations.filter((item) => item.rule === "grid-edge").length,
				unknownBackground: unknown,
				scrollOverflow,
				computedOffset,
				spacingMixed,
				violations,
				evidence: `capture ${boot.frame ? "ok" : "missing"}, parsed ${rows.length}/${reported ?? "—"}`,
			});
			console.log(`${name}: ${rows.length} elements, ${violations.length} violations`);
		}
	} finally {
		await guard.cleanup();
		await run("git", ["-C", REPO, "worktree", "remove", "--force", WORKTREE]);
		lock.release();
	}
	const clean = await guard.assertClean(ownProcesses);
	console.log(`processes in this run: baseline ${baseline} after ${clean.after}`);
	if (clean.failure) failures.push(clean.failure);
	const focusEnd = await frontmost();
	if (focusStart !== focusEnd) failures.push(`focus changed: ${focusStart} -> ${focusEnd}`);
	if (failures.length)
		runs.push({
			surface: "<probe>",
			theme: "-",
			count: 0,
			violations: failures.map((line) => finding("<probe>", "-", "harness", line, "clean processes and unchanged focus")),
			evidence: "process baseline and focus gates",
		});
	mkdirSync(dirname(OPTIONS.reportPath), { recursive: true });
	writeFileSync(OPTIONS.reportPath, renderReport(runs, COMMIT, OPTIONS.flags), "utf8");
	const total = runs.reduce((sum, item) => sum + item.violations.length, 0);
	console.log(`report ${OPTIONS.reportPath}: ${total} violations`);
	console.log(`focus changed: ${focusStart === focusEnd ? "no" : `yes (${focusStart} -> ${focusEnd})`}`);
	console.log(`exit ${total ? 1 : 0}`);
	return total ? 1 : 0;
}

async function main(): Promise<number> {
	const lock = createLock(`geometry-${RUN}`);
	try {
		await lock.acquire();
	} catch (error) {
		console.error(String(error));
		return 1;
	}
	try {
		return await runLocked(lock);
	} finally {
		lock.release();
	}
}

const code = await main();
process.exit(code);
