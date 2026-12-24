/**
 * Measure polish instead of judging it. Boots every documented surface through
 * `crust test` offscreen, reads the `PERCH_GEOMETRY=1` dump from the run log, and
 * writes a baseline report. No focus change, no OS input:
 * `bun scripts/geometry-audit.ts`.
 *
 * A run that measures fewer rows than it selected is a failure, not a green
 * result: the report is still written, marked partial, and the exit code is 1.
 */
import { mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CaptureLock } from "./capture-surfaces/lock.ts";
import { GEOMETRY_CACHE_ROOT, pruneCrustTest, pruneGeometryCache, removeRunDir } from "./capture-surfaces/home-cache.ts";
import { RuntimeGuard } from "./capture-surfaces/processes.ts";
import { assertOwnSpace } from "./capture-surfaces/space.ts";
import { NATIVE_PANEL } from "./capture-surfaces/surfaces.ts";
import { run } from "./capture-surfaces/util.ts";
import { committedCounts } from "./geometry-audit/baseline.ts";
import { coverage } from "./geometry-audit/completeness.ts";
import { dryReport } from "./geometry-audit/dry.ts";
import { createLock } from "./geometry-audit/lock-seam.ts";
import { parseOptions } from "./geometry-audit/options.ts";
import { chainCounts, chainProcesses, formatChain, type ChainMarkers } from "./geometry-audit/process-chain.ts";
import { publish, writeReport } from "./geometry-audit/publish.ts";
import type { SurfaceRun } from "./geometry-audit/report.ts";
import { measureSurface, surfaceLabel } from "./geometry-audit/surface-run.ts";
import { unmeasuredReason } from "./geometry-audit/verdict.ts";

const REPO = resolve(import.meta.dir, "..");
const RUN = `${Date.now()}-${process.pid}`;
const CACHE = join(homedir(), "Library", "Caches", "perch-geometry", RUN);
const REPORT = join(REPO, "docs", "design", "geometry-report.md");
/** crust test never activates; the field stays for the report's focus line. */
const FOCUS = "crust test activation never";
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
/**
 * The previous committed run's counts, read at the audited commit. A scratch
 * `--report` must not become its own reference, and an aborted run may already
 * have overwritten the file on disk, so the working copy is never the source.
 */
const PREVIOUS = await committedCounts(REPO, COMMIT, "docs/design/geometry-report.md");

async function runLocked(lock: CaptureLock): Promise<number> {
	if (process.env.PERCH_AUDIT_DRY === "1") return dryReport(OPTIONS, COMMIT);
	pruneGeometryCache(GEOMETRY_CACHE_ROOT);
	pruneCrustTest(join(REPO, ".crust", "test"), { allowedRoot: join(REPO, ".crust") });
	mkdirSync(CACHE, { recursive: true });
	mkdirSync(join(CACHE, "logs"), { recursive: true });
	const configUrl = pathToFileURL(join(REPO, "crust.probe.config.ts")).href;
	const config = (await import(configUrl)).default as {
		testing?: { activation?: string; space?: string };
	};
	if (config.testing?.activation !== "none")
		throw new Error(`geometry audit requires testing.activation="none", got ${JSON.stringify(config.testing?.activation)}`);
	assertOwnSpace(config);
	const markers: ChainMarkers = { cache: CACHE, worktree: CACHE };
	const failures: string[] = [];
	const guard = new RuntimeGuard("geometry audit process leak");
	const runs: SurfaceRun[] = [];
	// A signal or an uncaught throw still publishes: a killed audit must leave a
	// partial report behind, never a stale baseline that reads as this run's result.
	let published = false;
	const abort = (): void => {
		if (published) return;
		published = true;
		try {
			rmSync(CACHE, { recursive: true, force: true });
		} catch {}
		const report = writeReport({
			runs,
			gap: coverage(runs, OPTIONS.surfaces),
			failures,
			focusStart: FOCUS,
			focusEnd: FOCUS,
			reportPath: OPTIONS.reportPath,
			commit: COMMIT,
			flags: OPTIONS.flags,
			previous: PREVIOUS,
		});
		console.error(`aborted: report written partial (${report.reason || "no gap recorded"})`);
	};
	guard.install(async () => {
		abort();
		lock.release();
	});
	const chainBefore = await chainProcesses(markers);
	console.log(`chain baseline ${chainBefore.length} ${JSON.stringify(chainCounts(chainBefore))}`);
	if (chainBefore.length) failures.push(`chain pre-existing: ${formatChain(chainBefore)}`);
	const gap = () => coverage(runs, OPTIONS.surfaces);
	let code = 1;
	try {
		const screensUrl = pathToFileURL(join(REPO, "src", "screens.ts")).href;
		const module = (await import(screensUrl)) as {
			screenActions: (name: string, worktree: string) => Array<{ action: string }>;
		};
		for (const surface of OPTIONS.surfaces) {
			if (surface.nativePanel) {
				runs.push({ surface: surface.name, theme: surface.theme, count: 0, declared: `${NATIVE_PANEL} ${surface.nativePanel}`, violations: [], evidence: `${NATIVE_PANEL} ${surface.nativePanel}` });
				continue;
			}
			if (surface.screen && module.screenActions(surface.screen, REPO).length === 0 && !surface.seed && surface.name !== "home") {
				// `no-seam` is terminal, never clean: the surface was selected, so a row
				// that opened nothing is a harness gap and must fail this run.
				runs.push({ surface: surface.name, theme: surface.theme, count: 0, harness: 1, declared: `no-seam: ${surface.screen} parks no action`, violations: [], evidence: `no-seam: ${surface.screen} parks no action` });
				failures.push(`no-seam ${surface.name} ${surface.theme}: ${surface.screen} parks no action`);
				continue;
			}
			const started = Date.now();
			const measured = await measureSurface({
				surface,
				cache: CACHE,
				worktree: REPO,
				guard,
			});
			runs.push(measured);
			const refused = unmeasuredReason(measured);
			console.log(
				refused ||
					`${surfaceLabel(surface)}: ${measured.count} elements, ${measured.violations.length} violations, ${Math.round((Date.now() - started) / 1000)}s`,
			);
		}
	} finally {
		await guard.cleanup();
		try {
			rmSync(CACHE, { recursive: true, force: true });
		} catch {}
		try {
			const chainAfter = await chainProcesses(markers);
			console.log(`chain after ${chainAfter.length} ${JSON.stringify(chainCounts(chainAfter))}`);
			if (chainAfter.length) failures.push(`chain leak: after ${chainAfter.length} | ${formatChain(chainAfter)}`);
		} finally {
			lock.release();
			// Every ending publishes: a throw above still writes a partial report first.
			published = true;
			code = publish({
				runs,
				gap: gap(),
				failures,
				focusStart: FOCUS,
				focusEnd: FOCUS,
				reportPath: OPTIONS.reportPath,
				commit: COMMIT,
				flags: OPTIONS.flags,
				previous: PREVIOUS,
			});
		}
	}
	return code;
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
