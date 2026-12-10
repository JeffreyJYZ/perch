/**
 * Measure polish instead of judging it. Boots every documented surface offscreen,
 * reads the `PERCH_GEOMETRY=1` dump from the app log, and writes a baseline report.
 * No focus change, no OS input: `bun scripts/geometry-audit.ts`.
 *
 * A run that measures fewer rows than it selected is a failure, not a green
 * result: the report is still written, marked partial, and the exit code is 1.
 */
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assertNoActivation, frontmost } from "./capture-surfaces/activation.ts";
import { assertOwnSpace } from "./capture-surfaces/space.ts";
import { LAUNCHER } from "./capture-surfaces/boot.ts";
import { CaptureLock } from "./capture-surfaces/lock.ts";
import { RuntimeGuard } from "./capture-surfaces/processes.ts";
import { NATIVE_PANEL, SURFACES } from "./capture-surfaces/surfaces.ts";
import { run } from "./capture-surfaces/util.ts";
import {
	underRoot,
	worktreeGate,
	worktreeLease,
	worktreePaths,
} from "./capture-surfaces/worktree.ts";
import { committedCounts } from "./geometry-audit/baseline.ts";
import { coverage } from "./geometry-audit/completeness.ts";
import { dryReport } from "./geometry-audit/dry.ts";
import { createLock } from "./geometry-audit/lock-seam.ts";
import { parseOptions } from "./geometry-audit/options.ts";
import { overlayChangedFiles } from "./geometry-audit/overlay.ts";
import { chainCounts, chainProcesses, formatChain, type ChainMarkers } from "./geometry-audit/process-chain.ts";
import { publish, writeReport } from "./geometry-audit/publish.ts";
import { installPump } from "./geometry-audit/pump.ts";
import type { SurfaceRun } from "./geometry-audit/report.ts";
import { measureSurface, surfaceLabel } from "./geometry-audit/surface-run.ts";
import { unmeasuredReason } from "./geometry-audit/verdict.ts";

const REPO = resolve(import.meta.dir, "..");
const RUN = `${Date.now()}-${process.pid}`;
const CACHE = join(homedir(), "Library", "Caches", "perch-geometry", RUN);
const WORKTREE = join(homedir(), "dev", "worktrees", "perch-crust", `geometry-${RUN}`);
const REPORT = join(REPO, "docs", "design", "geometry-report.md");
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
	mkdirSync(CACHE, { recursive: true });
	mkdirSync(join(CACHE, "logs"), { recursive: true });
	mkdirSync(dirname(WORKTREE), { recursive: true });
	writeFileSync(join(CACHE, "launcher.ts"), LAUNCHER, { mode: 0o700 });
	const configUrl = pathToFileURL(join(REPO, "crust.probe.config.ts")).href;
	const config = (await import(configUrl)).default as Parameters<typeof assertNoActivation>[0];
	assertNoActivation(config);
	assertOwnSpace(config);
	const markers: ChainMarkers = { cache: CACHE, worktree: WORKTREE };
	const failures: string[] = [];
	const guard = new RuntimeGuard("geometry audit process leak");
	// One lease owns exactly the path this run creates, so a signal, a throw or a
	// normal exit removes it and never touches a concurrent run's tree.
	const tree = worktreeLease({ repo: REPO, path: WORKTREE, log: (line) => console.log(line) });
	const runs: SurfaceRun[] = [];
	const focusStart = await frontmost();
	// A signal or an uncaught throw still publishes: a killed audit must leave a
	// partial report behind, never a stale baseline that reads as this run's result.
	let published = false;
	const abort = (): void => {
		if (published) return;
		published = true;
		const report = writeReport({
			runs,
			gap: coverage(runs, OPTIONS.surfaces),
			failures,
			focusStart,
			focusEnd: focusStart,
			reportPath: OPTIONS.reportPath,
			commit: COMMIT,
			flags: OPTIONS.flags,
			previous: PREVIOUS,
		});
		console.error(`aborted: report written partial (${report.reason || "no gap recorded"})`);
	};
	guard.install(async () => {
		abort();
		await tree.dispose();
		lock.release();
	});
	// Baseline is taken before the first launch; this run's paths are otherwise absent.
	const chainBefore = await chainProcesses(markers);
	console.log(`chain baseline ${chainBefore.length} ${JSON.stringify(chainCounts(chainBefore))}`);
	if (chainBefore.length) failures.push(`chain pre-existing: ${formatChain(chainBefore)}`);
	const treesBefore = underRoot(await worktreePaths(REPO), dirname(WORKTREE));
	console.log(`worktrees ${dirname(WORKTREE)}: baseline ${treesBefore.length}`);
	const gap = () => coverage(runs, OPTIONS.surfaces);
	let code = 1;
	try {
		await tree.create(COMMIT);
		symlinkSync(join(REPO, "node_modules"), join(WORKTREE, "node_modules"), "dir");
		console.log(`overlay ${overlayChangedFiles(REPO, WORKTREE)} working-tree files`);
		installPump(WORKTREE);
		const screensUrl = pathToFileURL(join(WORKTREE, "src", "screens.ts")).href;
		const module = (await import(screensUrl)) as {
			screenActions: (name: string, worktree: string) => Array<{ action: string }>;
		};
		for (const surface of OPTIONS.surfaces) {
			if (surface.nativePanel) {
				runs.push({ surface: surface.name, theme: surface.theme, count: 0, declared: `${NATIVE_PANEL} ${surface.nativePanel}`, violations: [], evidence: `${NATIVE_PANEL} ${surface.nativePanel}` });
				continue;
			}
			if (surface.screen && module.screenActions(surface.screen, WORKTREE).length === 0 && !surface.seed && surface.name !== "home") {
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
				worktree: WORKTREE,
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
			const chainAfter = await chainProcesses(markers);
			console.log(`chain after ${chainAfter.length} ${JSON.stringify(chainCounts(chainAfter))}`);
			if (chainAfter.length) failures.push(`chain leak: after ${chainAfter.length} | ${formatChain(chainAfter)}`);
		} finally {
			await tree.dispose();
			const { after: treesAfter, failure: treeLeak } = await worktreeGate(
				REPO,
				dirname(WORKTREE),
				treesBefore,
				WORKTREE,
			);
			console.log(`worktrees ${dirname(WORKTREE)}: baseline ${treesBefore.length} after ${treesAfter.length}`);
			if (treeLeak) failures.push(treeLeak);
			lock.release();
			// Every ending publishes: a throw above still writes a partial report first.
			published = true;
			const focusEnd = await frontmost();
			code = publish({
				runs,
				gap: gap(),
				failures,
				focusStart,
				focusEnd,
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
