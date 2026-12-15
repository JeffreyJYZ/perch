/**
 * A probe boot writes the effective theme into a tracked file before first paint. Its
 * own graceful-exit hook cannot help a capture: the cell calls `process.exit`, which
 * skips `beforeExit`, and an interrupted run skips it too. Restore every boot-written
 * file from its committed blob when the capture ends, so a baseline commit taken
 * afterwards can never ship a dev override as source.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const REPO = resolve(import.meta.dir, "..", "..");

/** Tracked files a boot rewrites. Add a path here if the boot gains another seam. */
export const BOOT_WRITTEN_FILES = ["public/theme-boot.js"] as const;

/** Path -> committed content. Injected in tests so no boot is needed to dirty a copy. */
export type FileTable = ReadonlyMap<string, string>;

export type RestoreDeps = {
	table: FileTable;
	read: (path: string) => string;
	write: (path: string, contents: string) => void;
	log: (line: string) => void;
};

/**
 * Restore only files whose on-disk bytes differ from the blob. Returns the count;
 * the caller logs only a non-zero count, so a clean run prints nothing.
 */
export function restoreBootFiles(deps: RestoreDeps): number {
	let restored = 0;
	for (const [path, committed] of deps.table) {
		if (deps.read(path) === committed) continue;
		deps.write(path, committed);
		restored += 1;
	}
	if (restored > 0) deps.log(`restored ${restored} boot-written file(s) to committed content`);
	return restored;
}

/** Read a tracked file's committed content from git, never from a hand-copied constant. */
export function committedTable(paths: readonly string[] = BOOT_WRITTEN_FILES, repo = REPO): FileTable {
	const table = new Map<string, string>();
	for (const path of paths) {
		const result = Bun.spawnSync(["git", "show", `HEAD:${path}`], {
			cwd: repo,
			stdout: "pipe",
			stderr: "pipe",
		});
		if (result.exitCode !== 0) {
			throw new Error(`git show HEAD:${path} failed: ${new TextDecoder().decode(result.stderr).trim()}`);
		}
		table.set(path, new TextDecoder().decode(result.stdout));
	}
	return table;
}

/** The real restore, using disk and the current HEAD blobs. */
export function restoreBoots(): number {
	return restoreBootFiles({
		table: committedTable(),
		read: (path) => {
			try {
				return readFileSync(join(REPO, path), "utf8");
			} catch {
				return "";
			}
		},
		write: (path, contents) => writeFileSync(join(REPO, path), contents),
		log: (line) => console.log(line),
	});
}

/** The restore action; injected in tests so signal teardown needs no real file. */
export type Restore = () => void;

/** Process hooks are injected in tests, so signal teardown needs no real signal. */
export type ExitHooks = {
	once: (event: "SIGINT" | "SIGTERM" | "beforeExit", handler: () => void) => void;
	on: (event: "uncaughtException" | "unhandledRejection", handler: (error: unknown) => void) => void;
	exit: (code: number) => void;
};

const processHooks: ExitHooks = {
	once: (event, handler) => void process.once(event, handler),
	on: (event, handler) => void process.on(event, handler),
	exit: (code) => process.exit(code),
};

/**
 * Install the run's teardown. The returned function is idempotent: the success path,
 * a signal and an uncaught error can all call it without restoring twice.
 */
export function installBootRestore(
	restore: Restore = restoreBoots,
	hooks: ExitHooks = processHooks,
): Restore {
	let finished = false;
	const finish = (): void => {
		if (finished) return;
		finished = true;
		try {
			restore();
		} catch (error) {
			console.error(`boot restore failed: ${error instanceof Error ? error.message : String(error)}`);
		}
	};
	const stop = (code: number): void => {
		finish();
		hooks.exit(code);
	};
	hooks.once("SIGINT", () => stop(130));
	hooks.once("SIGTERM", () => stop(143));
	hooks.once("beforeExit", finish);
	hooks.on("uncaughtException", (error) => {
		console.error(error);
		stop(1);
	});
	hooks.on("unhandledRejection", (error) => {
		console.error(error);
		stop(1);
	});
	return finish;
}
