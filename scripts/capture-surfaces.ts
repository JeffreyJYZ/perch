/**
 * Shoot every documented surface in both themes from one detached HEAD worktree, with
 * no model call and no focus change: `bun scripts/capture-surfaces.ts`. Frames and
 * worktrees live outside the checkout; only pixel-verified PNGs are copied into
 * docs/design/preview/. `SEAM_FILES` is always overlaid, so an uncommitted seam is
 * framed rather than silently replaced by HEAD. `PERCH_CAPTURE_OVERLAY` adds more paths.
 */
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assertNoActivation, frontmost } from "./capture-surfaces/activation.ts";
import { assertOwnSpace } from "./capture-surfaces/space.ts";
import { LAUNCHER } from "./capture-surfaces/boot.ts";
import { classifyFocus } from "./capture-surfaces/focus-classify.ts";
import { createRestorer, recordFrontmost } from "./capture-surfaces/focus-restore.ts";
import { shootAll } from "./capture-surfaces/loop.ts";
import { CaptureLock } from "./capture-surfaces/lock.ts";
import { installMetrics } from "./capture-surfaces/metrics.ts";
import { optionsOrExit } from "./capture-surfaces/options.ts";
import { overlayWorktree, screenActions } from "./capture-surfaces/overlay.ts";
import { RuntimeGuard } from "./capture-surfaces/processes.ts";
import { printSummary, writeCaptureReport } from "./capture-surfaces/report.ts";
import { fitsNote, runFailures } from "./capture-surfaces/run-check.ts";
import type { Row } from "./capture-surfaces/util.ts";
import {
	underRoot,
	worktreeGate,
	worktreeLease,
	worktreePaths,
} from "./capture-surfaces/worktree.ts";

const REPO = resolve(import.meta.dir, "..");
const RUN = `${Date.now()}-${process.pid}`;
const CACHE = join(homedir(), "Library", "Caches", "perch-capture", RUN);
const WORKTREE = join(homedir(), "dev", "worktrees", "perch-crust", `capture-${RUN}`);
const OPTIONS = optionsOrExit(process.argv);
const PREVIEW_OVERRIDE = process.env.PERCH_CAPTURE_PREVIEW?.trim();
// A `--report` probe writes frames only to cache; the report path is its sole repo output.
const PREVIEW = OPTIONS.reportOnly
	? join(CACHE, "preview")
	: PREVIEW_OVERRIDE
		? resolve(PREVIEW_OVERRIDE)
		: join(REPO, "docs", "design", "preview");
const PREVIEW_LABEL = PREVIEW_OVERRIDE && !OPTIONS.reportOnly ? PREVIEW : undefined;
const LOCK_PATH = join(homedir(), "Library", "Caches", "perch-capture", ".lock");

async function main(): Promise<number> {
	const started = Date.now();
	// Opt-in marker only: PERCH_ALLOW_ACTIVATION never changes this runner's default policy.
	const allowActivation = process.env.PERCH_ALLOW_ACTIVATION === "1";
	console.log(`activation flag ${allowActivation ? "set (owner-approved)" : "unset"}`);
	const owner = await recordFrontmost();
	const restorer = createRestorer(owner);
	console.log(
		`frontmost recorded ${owner?.name ?? "unknown"} (${owner?.bundleId ?? "no bundle id"})`,
	);
	mkdirSync(PREVIEW, { recursive: true });
	// Lock before touching the worktree, cache or app port. A sibling's runtime is
	// never ours to kill; waiting here is what keeps the two runs from clobbering.
	mkdirSync(dirname(LOCK_PATH), { recursive: true });
	const lock = new CaptureLock({
		path: LOCK_PATH,
		label: `capture-${RUN}`,
		pid: process.pid,
		onMessage: (message) => console.log(message),
	});
	try {
		await lock.acquire();
		lock.assertHeld();
	} catch (error) {
		console.error(String(error));
		return 1;
	}
	mkdirSync(CACHE, { recursive: true });
	mkdirSync(join(CACHE, "logs"), { recursive: true });
	mkdirSync(dirname(WORKTREE), { recursive: true });
	writeFileSync(join(CACHE, "launcher.ts"), LAUNCHER, { mode: 0o700 });
	// Every launch below — each theme HOME and each seam overlay — goes through one
	// guard, so the baseline/after pair covers all of them, not just the first frame.
	// One lease owns exactly the path this run creates, so a signal, a throw or a
	// normal exit removes it and never touches a concurrent run's tree.
	const tree = worktreeLease({ repo: REPO, path: WORKTREE, log: (line) => console.log(line) });
	const guard = new RuntimeGuard("crust/src/runtime after capture matrix");
	// Signal and uncaught-error handlers hand the owner's window back as well.
	guard.install(async () => {
		await restorer.restore();
		await tree.dispose();
		lock.release();
	});
	const baselineCount = await guard.baseline();
	console.log(`processes crust/src/runtime: baseline ${baselineCount}`);
	const treesBefore = underRoot(await worktreePaths(REPO), dirname(WORKTREE));
	console.log(`worktrees ${dirname(WORKTREE)}: baseline ${treesBefore.length}`);
	const failures: string[] = [];
	let rows: Row[] = [];
	let focusStart = "";
	try {
		await tree.create("HEAD");
		symlinkSync(join(REPO, "node_modules"), join(WORKTREE, "node_modules"), "dir");
		console.log(`overlay ${overlayWorktree(REPO, WORKTREE)} working-tree files (theme seam included)`);
		installMetrics(WORKTREE);
		// Assert on the file crust actually loads in the worktree (crust.config.ts, now the probe
		// config), not on a sibling that nothing reads.
		const loadedUrl = pathToFileURL(join(WORKTREE, "crust.config.ts")).href;
		const loaded = (await import(loadedUrl)).default as Parameters<typeof assertNoActivation>[0];
		assertNoActivation(loaded);
		assertOwnSpace(loaded);
		const actions = await screenActions(WORKTREE);
		focusStart = await frontmost();
		// Kill only the PIDs this run recorded. No name-pattern sweep: that reached
		// a live sibling lane. The lock frees only after the worktree is gone.
		const shot = await shootAll({
			surfaces: OPTIONS.surfaces,
			cache: CACHE,
			preview: PREVIEW,
			previewLabel: PREVIEW_LABEL,
			worktree: WORKTREE,
			actions,
			lock,
			guard,
			restore: () => restorer.restore(),
		});
		rows = shot.rows;
		failures.push(...shot.failures);
		// The lock must name this run until the last surface is finished and torn down.
		try {
			lock.assertHeld();
		} catch (error) {
			failures.push(String(error));
		}
		await guard.cleanup();
	} finally {
		// cleanup is idempotent, so a throw above still kills this run's PIDs here.
		await guard.cleanup();
		await tree.dispose();
		lock.release();
		const { after: treesAfter, failure: treeLeak } = await worktreeGate(
			REPO,
			dirname(WORKTREE),
			treesBefore,
			WORKTREE,
		);
		console.log(`worktrees ${dirname(WORKTREE)}: baseline ${treesBefore.length} after ${treesAfter.length}`);
		if (treeLeak) failures.push(treeLeak);
	}
	const { after: afterCount, failure: leak } = await guard.assertClean();
	console.log(`processes crust/src/runtime: baseline ${baselineCount} after ${afterCount}`);
	if (leak) failures.push(leak);
	const focusEnd = await frontmost();
	const focus = classifyFocus(focusStart, focusEnd, restorer.switches, restorer.lastSwitchedTo);
	if (focus.failed) failures.push(focus.line);
	else console.log(focus.line);
	const a = rows.find((row) => row.surface === "transcript");
	const b = rows.find((row) => row.surface === "transcript-bottom");
	const fits = fitsNote(rows);
	if (fits) {
		if (a) a.evidence += ` | ${fits}`;
		if (b) b.evidence += ` | ${fits}`;
	}
	// Distinctness, an undeclared `no-seam` and the landed-frame re-read all live in
	// one place so the entry stays under the cap and the checks stay testable.
	failures.push(...runFailures(rows));
	const frames = rows.filter((row) => row.hash).length;
	const verified = rows.filter((row) => row.dest && row.hash).length;
	const code = failures.length ? 1 : 0;
	const summary = [
		`flags ${OPTIONS.flags}`,
		`processes crust/src/runtime: baseline ${baselineCount} after ${afterCount}`,
		focus.line,
		`surfaces ${OPTIONS.surfaces.length} (one boot per surface)`,
		`landed ${verified}/${frames} destinations re-read and hash-matched to their source`,
		`restores ${restorer.restores} to frontmost ${owner?.name ?? "unknown"} (${restorer.activations} activations)`,
		"note: one-boot-per-theme was tried and removed; a reused WKWebView composites one frame then suspends, so it cannot capture without an activated window. Default is one boot per surface.",
		`wall ${Date.now() - started}ms for ${OPTIONS.surfaces.length} surfaces`,
		`exit ${code} (${frames} frames)`,
		"",
	];
	if (OPTIONS.reportOnly) {
		writeCaptureReport(OPTIONS.reportPath, rows, summary, failures);
		console.log(`report ${OPTIONS.reportPath}: ${failures.length} failures (${frames} frames)`);
	} else {
		printSummary(rows, failures, summary, code, frames);
	}
	return code;
}

const code = await main();
process.exit(code);
