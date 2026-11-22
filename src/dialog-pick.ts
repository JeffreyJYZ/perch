/**
 * Native adapter loading plus folder-pick truth.
 *
 * `import.meta.resolve("crust")` fails inside a compiled app (`/$bunfs/root` has no package), so a
 * URL-based loader silently returned `undefined` for every adapter. Since crust v0.2.13 the
 * documented `crust/native/darwin` entry re-exports the adapters as literal static exports, so the
 * bundler embeds each one; every load still writes one startup line through `log`.
 *
 * A panel pick is then classified here: one adapter call, one outcome line, one answer the page can
 * read. A pick is `{ paths }`, a human cancel is `{ paths: [] }`, and a failure either throws or
 * names itself in `message`. Never log the chosen folder — except the `PERCH_PICK_DIR` dev
 * validation seam below, whose whole purpose is to name the folder it resolved.
 */
import { statSync } from "node:fs";
import { isAbsolute } from "node:path";
import {
	darwinDialogAdapter,
	darwinKeychainAdapter,
	darwinMenuAdapter,
	darwinNotificationAdapter,
} from "crust/native/darwin";
import { log } from "./log.ts";

export type PickAnswer = {
	paths?: unknown;
	message?: unknown;
	reason?: unknown;
	code?: unknown;
};

export type PickAdapter = (
	options: { directory: true },
) => PickAnswer | void | Promise<PickAnswer | void>;

export type PickResult = { path: string | null; reason?: string };

export type PickNote = (message: string, fields?: Record<string, unknown>) => void;

/** The dev-only env override, refused the moment the process is a built bundle. */
export const PICK_ENV = "PERCH_PICK_DIR";

export type DirCheck = (path: string) => boolean;
export type PickEnvOptions = {
  value?: string;
  bundleMarker?: string;
  checkDir?: DirCheck;
  logLine?: (line: string) => void;
};

/** crust's darwin dialog adapter, the same factory its runtime mounts for dialog.openPanel. */
export type NativeDialog = {
	darwinDialogAdapter(): { pickOpen(options: { directory?: boolean }): Promise<PickAnswer> };
};

export type NativeLoaders = Record<string, () => unknown>;
export type NativeNote = (level: "info" | "warn", message: string) => void;

/**
 * crust v0.2.13's documented entry: static named exports, so `bun build --compile` embeds each
 * adapter without resolving a package path that does not exist under `/$bunfs/root`. Keys stay the
 * module names the callers and log lines use; each loader returns the namespace shape they expect.
 */
export const NATIVE_LOADERS: NativeLoaders = {
	"platform/darwin/dialog.ts": () => ({ darwinDialogAdapter }),
	"platform/darwin/keychain.ts": () => ({ darwinKeychainAdapter }),
	"platform/darwin/menu-api.ts": () => ({ darwinMenuAdapter }),
	"platform/darwin/notifications.ts": () => ({ darwinNotificationAdapter }),
};

/** One line per module, with the refusal reason when it did not load. */
export function nativeLoadNote(module: string, failure?: string): string {
	return failure
		? `native ${module} failed: ${failure}`
		: `native ${module} loaded`;
}

const nativeNote: NativeNote = (level, message) => log[level](message);

/** The loader menu.ts and notify.ts receive; both keep their existing one-argument call. */
export async function native<T>(
	file: string,
	loaders: NativeLoaders = NATIVE_LOADERS,
	note: NativeNote = nativeNote,
): Promise<T | undefined> {
	const load = loaders[file];
	if (!load) {
		note("warn", nativeLoadNote(file, "no bundled loader"));
		return undefined;
	}
	try {
		const source = load() as T;
		note("info", nativeLoadNote(file));
		return source;
	} catch (error) {
		note("warn", nativeLoadNote(file, messageOf(error) || "unknown error"));
		return undefined;
	}
}

/** The one sentence a refusal carries, whether it arrived as an Error or a typed answer. */
export function messageOf(value: unknown): string {
	if (value instanceof Error) return value.message || value.name;
	if (typeof value === "string") return value;
	if (value && typeof value === "object") {
		const answer = value as { message?: unknown; reason?: unknown };
		if (typeof answer.message === "string" && answer.message) return answer.message;
		if (typeof answer.reason === "string" && answer.reason) return answer.reason;
	}
	return "";
}

function firstPath(answer: PickAnswer | void): string | null {
	const paths = answer?.paths;
	if (!Array.isArray(paths)) return null;
	const first = paths[0];
	return typeof first === "string" && first ? first : null;
}

/**
 * Run one pick and classify it. `note` is injected in tests so the log line is an assertion;
 * production uses `log.warn`, which writes app.jsonl where the picker's silence used to be.
 */
export async function pickFolder(
	adapter: PickAdapter,
	note: PickNote = log.warn,
): Promise<PickResult> {
	let answer: PickAnswer | void;
	try {
		answer = await adapter({ directory: true });
	} catch (error) {
		const reason = messageOf(error) || "folder picker failed";
		note(`folder pick error: ${reason}`, { command: "worktree.pick", status: "error" });
		return { path: null, reason };
	}

	const path = firstPath(answer);
	if (path) {
		note("folder pick picked", { command: "worktree.pick", status: "picked" });
		return { path };
	}

	const reason = messageOf(answer);
	if (reason) {
		note(`folder pick refused: ${reason}`, { command: "worktree.pick", status: "refused" });
		return { path: null, reason };
	}

	note("folder pick cancelled", { command: "worktree.pick", status: "cancelled" });
	return { path: null };
}

/** Real filesystem check: absolute path that names an existing directory. */
export const dirExists: DirCheck = (path) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

/**
 * The one `worktree.pick` decision. With `PERCH_PICK_DIR` set in dev, return that absolute
 * directory through the same `{path, reason?}` contract after one log line — the native panel
 * is never called. Any other case (env absent, or a built bundle) falls through to `pickFolder`,
 * so the real adapter path is byte-for-byte unchanged. `checkDir`/`logLine` are injected in tests.
 */
export async function resolvePick(
  adapter: PickAdapter,
  options: PickEnvOptions = {},
  note: PickNote = log.warn,
): Promise<PickResult> {
  const { value, bundleMarker, checkDir = dirExists } = options;
  const say = options.logLine ?? ((line: string) => log.info(line));
  if (value && !bundleMarker) {
    if (!isAbsolute(value) || !checkDir(value)) {
      const reason = `${PICK_ENV} must be an absolute existing directory: ${value}`;
      say(`folder pick validation refused: ${reason}`);
      return { path: null, reason };
    }
    say(`folder pick validation: ${value}`);
    return { path: value };
  }
  return pickFolder(adapter, note);
}
