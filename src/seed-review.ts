/**
 * Dev-only review seeding. `PERCH_SEED_REVIEW=<name>` builds a throwaway git
 * repository under the probe HOME (one committed file, then one modified hunk)
 * and writes a session whose worktree is that repository. Its last turn records
 * an edit to the modified file, so `diff {id}` reads a stable, non-empty patch
 * and the review pane opens against it. A built bundle refuses before any write.
 */
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { GIT_MISSING, gitBinary } from "./agent/git/git-binary.ts";
import { log } from "./log.ts";
import { builtBundleMarker } from "./screens.ts";
import { SEED_ACTION } from "./seed.ts";
import { seedAt, seedOffset } from "./seed-time.ts";
import { fileExists, sessionLogPath, sessionMetaPath, writeJsonAtomic } from "./store/paths.ts";
import { push } from "./ui-state.ts";

export const SEED_REVIEW_ENV = "PERCH_SEED_REVIEW";
const FIXTURE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SESSION_ID = /^\d{8}-\d{6}-\d+$/;
const REPO_DIR = "perch-review-fixture";
/** Stable, absolute display path: the header renders meta.worktree verbatim, so a
 * random probe HOME in that string would make two captures of the same diff differ. */
const ALIAS_NAME = "perch-review-seed-worktree";

export type ReviewSeedResult = { id?: string; worktree?: string; reason?: string };
export type GitStep = { code: number; stdout: string; stderr?: string };
export type RunGit = (cwd: string, args: string[]) => GitStep;

export type SeedReviewOptions = {
	value?: string;
	bundleMarker?: string;
	fixturesDir?: string;
	home?: string;
	now?: number;
	enqueue?: (action: string, args?: Record<string, unknown>) => unknown;
	say?: (line: string) => void;
	runGit?: RunGit;
};

const defaultRunGit: RunGit = (cwd, args) => {
	const program = gitBinary();
	if (!program) return { code: 1, stdout: "", stderr: GIT_MISSING };
	const proc = Bun.spawnSync([program, ...args], { cwd, stdout: "pipe", stderr: "pipe" });
	return {
		code: proc.exitCode ?? 1,
		stdout: proc.stdout.toString("utf8"),
		stderr: proc.stderr.toString("utf8"),
	};
};

type ReviewFixture = {
	id: string;
	title: string;
	model: string;
	atOffsetMs: number;
	branch: string;
	file: string;
	committed: string;
	modified: string;
	events: Array<Record<string, unknown> & { atOffsetMs: number }>;
};

/**
 * Seed one named fixture. Every refusal returns a `reason` before any write, so
 * a bad name or a built bundle cannot leave a half-built repository behind.
 * Re-seeding a known id reuses it: one fixture makes exactly one session, ever.
 *
 * The repo lives under the probe HOME, which the capture runner gives each
 * surface afresh. The committed and modified texts come from the fixture, so
 * the patch git prints (and therefore the frame) is byte-stable across runs.
 */
export function seedReview(options: SeedReviewOptions = {}): ReviewSeedResult {
	const {
		value,
		bundleMarker,
		now = Date.now(),
		enqueue = push,
		say = (line: string) => log.info(line),
		runGit = defaultRunGit,
	} = options;
	if (!value) return {};
	const refuse = (reason: string): ReviewSeedResult => {
		say(`review seed refused: ${reason}`);
		return { reason };
	};
	if (bundleMarker) return refuse(`${SEED_REVIEW_ENV} is dev-only; built bundle refused`);
	if (!FIXTURE_NAME.test(value))
		return refuse(`${SEED_REVIEW_ENV} needs a fixture name, got "${value}"`);

	const dir = options.fixturesDir ?? resolve(process.cwd(), "src", "fixtures");
	const source = join(dir, `${value}.review.json`);
	if (!fileExists(source)) return refuse(`no review fixture named "${value}"`);
	let fixture: ReviewFixture;
	try {
		fixture = JSON.parse(readFileSync(source, "utf8")) as ReviewFixture;
	} catch {
		return refuse(`review fixture "${value}" has no readable JSON`);
	}
	if (typeof fixture?.id !== "string" || !SESSION_ID.test(fixture.id))
		return refuse(`review fixture "${value}" has no valid session id`);
	if (seedOffset(fixture.atOffsetMs) === undefined)
		return refuse(`review fixture "${value}" has no usable atOffsetMs`);
	if (typeof fixture.file !== "string" || !fixture.file || fixture.file.includes("/"))
		return refuse(`review fixture "${value}" has no file name at the repo root`);
	if (typeof fixture.committed !== "string" || typeof fixture.modified !== "string")
		return refuse(`review fixture "${value}" has no committed and modified text`);
	if (fixture.committed === fixture.modified)
		return refuse(`review fixture "${value}" has no change to diff`);
	if (!Array.isArray(fixture.events) || fixture.events.length === 0)
		return refuse(`review fixture "${value}" has no events`);

	const home = options.home ?? process.env.HOME ?? homedir();
	const repo = join(home, REPO_DIR);
	const worktree = join(tmpdir(), ALIAS_NAME);
	const metaTarget = sessionMetaPath(fixture.id);
	// The header renders meta.worktree verbatim. A random probe HOME in that string
	// makes two captures of the same diff differ, so the session holds a stable
	// alias; confinement and git both resolve it to the real repository under HOME.
	const pointAlias = (): void => {
		rmSync(worktree, { recursive: true, force: true });
		symlinkSync(repo, worktree, "dir");
	};
	if (fileExists(metaTarget)) {
		pointAlias();
		say(`review seed: reused ${fixture.id} from ${value}`);
		enqueue(SEED_ACTION, { id: fixture.id });
		return { id: fixture.id, worktree };
	}

	mkdirSync(repo, { recursive: true });
	writeFileSync(join(repo, fixture.file), fixture.committed, "utf8");
	const steps: Array<[string, string[]]> = [
		["init", ["init", "-q", "-b", typeof fixture.branch === "string" ? fixture.branch : "main"]],
		["add", ["add", "--", fixture.file]],
		[
			"commit",
			[
				"-c", "user.name=Perch Seed",
				"-c", "user.email=perch@example.invalid",
				"-c", "commit.gpgsign=false",
				"commit", "-q", "-m", "seed base",
			],
		],
	];
	for (const [label, args] of steps) {
		const step = runGit(repo, args);
		if (step.code !== 0)
			return refuse(`git ${label} failed: ${(step.stderr ?? "").trim() || `exit ${step.code}`}`);
	}
	writeFileSync(join(repo, fixture.file), fixture.modified, "utf8");
	const shown = runGit(repo, ["diff", "--no-color", "--", fixture.file]);
	if (shown.code !== 0)
		return refuse(`git diff failed: ${(shown.stderr ?? "").trim() || `exit ${shown.code}`}`);
	if (!shown.stdout.trim()) return refuse(`review fixture "${value}" produced an empty diff`);

	const lines: string[] = [];
	let seq = 0;
	for (const event of fixture.events) {
		const offset = seedOffset(event.atOffsetMs);
		if (offset === undefined) return refuse(`review fixture "${value}" has an event without a clock`);
		seq += 1;
		const stamped: Record<string, unknown> = { ...event, seq, at: seedAt(now, offset) };
		delete stamped.atOffsetMs;
		lines.push(JSON.stringify(stamped));
	}
	const anchor = seedAt(now, seedOffset(fixture.atOffsetMs) ?? 0);
	pointAlias();
	writeJsonAtomic(metaTarget, {
		id: fixture.id,
		title: fixture.title,
		worktree,
		model: fixture.model,
		createdAt: anchor,
		updatedAt: anchor,
	});
	writeFileSync(sessionLogPath(fixture.id), `${lines.join("\n")}\n`, "utf8");
	say(`review seed: wrote ${fixture.id} from ${value} at ${worktree}`);
	enqueue(SEED_ACTION, { id: fixture.id });
	return { id: fixture.id, worktree };
}

/** The one boot call site: env reads and the bundle guard live here, not in main. */
export function parkSeedReview(): ReviewSeedResult {
	return seedReview({ value: process.env[SEED_REVIEW_ENV], bundleMarker: builtBundleMarker() });
}
