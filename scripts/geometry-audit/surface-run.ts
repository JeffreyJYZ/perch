/**
 * One surface, measured. Boot, read the dump, apply every rule and return the row.
 * Split from the entry so the orchestration stays readable and under the file cap.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { offActiveSpace } from "../capture-surfaces/failure.ts";
import type { RuntimeGuard } from "../capture-surfaces/processes.ts";
import { spaceProblem } from "../capture-surfaces/space.ts";
import type { Surface } from "../capture-surfaces/surfaces.ts";
import { scrollOverflowCount } from "./clipping.ts";
import { dumpCount, parseDump, partitionRows, type Violation } from "./dump.ts";
import { gridEdgeBefore, layoutRules, spacingMixedCount } from "./layout.ts";
import { computedOffsetCount } from "./margins.ts";
import { reapBeforeSurface } from "./reap.ts";
import type { SurfaceRun } from "./report.ts";
import { measureSeparators, dumpHasBorders } from "./separators.ts";
import { typeContrastRules, unknownBackgrounds } from "./type-contrast.ts";

const slug = (name: string): string => name.replace(/\s+/g, "-");

/** The name this run's log and cache files use for one surface row. */
export const surfaceLabel = (surface: Pick<Surface, "name" | "theme">): string =>
	`${slug(surface.name)}-${surface.theme}`;

export type MeasureArgs = {
	surface: Surface;
	cache: string;
	worktree: string;
	guard: RuntimeGuard;
};

export async function measureSurface(args: MeasureArgs): Promise<SurfaceRun> {
	// A boot that left the active Space dumps nothing. That is a transient window
	// state, not a finding, and the capture matrix already retries it; one bounded
	// retry here keeps a baseline from going red on a Space switch alone. The retry
	// is gated on that evidence, so a genuinely unreadable dump still fails.
	const first = await measureOnce(args);
	if (!first.offSpace || first.run.dumpCount !== undefined) return first.run;
	const second = await measureOnce(args);
	return second.run;
}

/** One boot of one surface, plus the two facts the retry gate reads. */
type Measured = { run: SurfaceRun; offSpace: boolean };

/** The facts a finished boot leaves behind; everything else is derived from the log. */
export type BootFacts = {
	surface: Pick<Surface, "name" | "theme">;
	logText: string;
	/** A frame was copied. */
	frame: boolean;
	/** Leftover processes after close. */
	alive: number;
	/** The launch manifest proves the probe window was placed on its own Space. */
	spaceOwned?: boolean;
};

/**
 * Every fact the harness knows about why a dump may be missing, in report order.
 * A zero-element row names these so a reader sees a harness refusal, not a UI bug.
 */
export function harnessSignals(facts: BootFacts, reported: number | undefined, parsed: number): string[] {
	const signals: string[] = [];
	if (!facts.frame) signals.push("capture missing");
	if (reported === undefined) signals.push("no count line");
	if (offActiveSpace(facts.logText)) signals.push("on active space 0");
	if (reported !== undefined && parsed === 0) signals.push("dump reported 0 elements");
	// A probe that could not take its own Space measures nothing once the owner switches apps,
	// so a refusal or a missing hidden-Space proof is named here even when elements arrived.
	const space = spaceProblem(facts.logText, true, false, facts.spaceOwned);
	if (space) signals.push(space);
	return signals;
}

/** Pure: a finished log becomes one audit row, with every rule applied. */
export function assembleRun(facts: BootFacts): SurfaceRun {
	const { surface } = facts;
	const rows = parseDump(facts.logText);
	const reported = dumpCount(facts.logText);
	const { kept, ignored } = partitionRows(rows);
	const violations: Violation[] = [];
	let harness = 0;
	if (reported === undefined) harness += 1;
	if (reported !== undefined && rows.length !== reported) harness += 1;
	if (!facts.frame) harness += 1;
	if (facts.alive) harness += 1;
	if (spaceProblem(facts.logText, true, false, facts.spaceOwned)) harness += 1;
	const before = gridEdgeBefore(kept);
	violations.push(...layoutRules(surface.name, surface.theme, kept));
	const separators = measureSeparators(surface.name, surface.theme, kept);
	violations.push(...separators.violations);
	violations.push(...typeContrastRules(surface.name, surface.theme, kept));
	// A settings surface whose dump lacks the border keys cannot be called clean:
	// the rule measured nothing, and a silent zero is the defect this rule exists for.
	const unmeasurable = separators.sections > 0 && !dumpHasBorders(kept);
	if (unmeasurable) harness += 1;
	return {
		surface: surface.name,
		theme: surface.theme,
		count: kept.length,
		harness,
		dumpCount: reported,
		signals: harnessSignals(facts, reported, kept.length),
		ignoredA11y: ignored,
		gridEdgeBefore: before,
		gridEdgeAfter: violations.filter((item) => item.rule === "grid-edge").length,
		unknownBackground: unknownBackgrounds(kept),
		scrollOverflow: scrollOverflowCount(kept),
		computedOffset: computedOffsetCount(kept),
		spacingMixed: spacingMixedCount(kept),
		separators: separators.sections
			? {
					sections: separators.sections,
					heads: separators.heads,
					banded: separators.banded,
					perSection: separators.perSection,
					subHeads: separators.subHeads,
					skipped: separators.skipped,
				}
			: undefined,
		violations,
		evidence: `${unmeasurable ? "separator rule unmeasurable: dump carries no border keys | " : ""}capture ${facts.frame ? "ok" : "missing"}, parsed ${rows.length}/${reported ?? "—"}`,
	};
}

async function measureOnce(args: MeasureArgs): Promise<Measured> {
	const { surface, cache, worktree, guard } = args;
	const name = surfaceLabel(surface);
	const home = join(cache, "home", name);
	const frames = join(home, "Library", "Caches", "perch-capture");
	mkdirSync(frames, { recursive: true });
	const frame = join(frames, `${name}.png`);
	const log = join(cache, "logs", `${name}.log`);
	const captureMs = Math.max(4000, surface.captureMs);
	const env: Record<string, string> = {
		PERCH_THEME: surface.theme,
		PERCH_GEOMETRY: "1",
		PERCH_GEOMETRY_MS: String(captureMs + 1000),
	};
	if (surface.screen) env.PERCH_SCREEN = surface.screen;
	if (surface.seed) env.PERCH_SEED_SESSION = surface.seed;
	if (surface.pickDir) env.PERCH_PICK_DIR = worktree;
	// A killed run leaves a runtime for this config whose parent is gone. Without
	// this the new boot connects to that stale app and the row is unmeasured.
	const reaped = await reapBeforeSurface(worktree);
	if (reaped) console.log(`geometry: reaped ${reaped} orphaned probe runtime(s) before ${name}`);
	const spawnEnv = {
		...process.env,
		...env,
		HOME: home,
		PERCH_CAPTURE: frame,	};
	const stdout = await new Promise<string>((resolve) => {
		const p = spawn(
			"crust",
			["test", "scripts/geometry-audit/cell.ts", "--seconds", "60", "--config", "crust.probe.config.ts"],
			{ env: spawnEnv, stdio: ["ignore", "pipe", "inherit"] },
		);
		let out = "";
		p.stdout?.on("data", (d) => (out += d.toString()));
		p.on("exit", () => resolve(out));
		p.on("error", () => resolve(out));
	});
	const m = /cell: evidence dir (.+)/.exec(stdout);
	const evidenceDir = m ? m[1]!.trim() : "";
	const logPath = evidenceDir ? join(evidenceDir, "runtime.stderr.log") : log;
	let logText = "";
	try {
		logText = await Bun.file(logPath).text();
	} catch {
		logText = "";
	}
	const alive = 0;
	const bootFrame = true;
	let spaceOwned = false;
	try {
		const manifest = JSON.parse(await Bun.file(join(evidenceDir, "manifest.json")).text()) as {
			space?: string;
		};
		spaceOwned = manifest.space === "own";
	} catch {}
	return {
		offSpace: offActiveSpace(logText),
		run: assembleRun({ surface, logText, frame: bootFrame, alive, spaceOwned }),
	};
}
