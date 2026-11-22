/**
 * Native adapter loading plus folder-pick truth.
 *
 * `import.meta.resolve("crust")` fails inside a compiled app (`/$bunfs/root` has no package), so a
 * URL-based loader silently returned `undefined` for every adapter. Each module below is a literal
 * require the bundler embeds, and every load writes one startup line through `log`.
 *
 * A panel pick is then classified here: one adapter call, one outcome line, one answer the page can
 * read. A pick is `{ paths }`, a human cancel is `{ paths: [] }`, and a failure either throws or
 * names itself in `message`. Never log the chosen folder.
 */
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

/** crust's darwin dialog adapter, the same factory its runtime mounts for dialog.openPanel. */
export type NativeDialog = {
	darwinDialogAdapter(): { pickOpen(options: { directory?: boolean }): Promise<PickAnswer> };
};

export type NativeLoaders = Record<string, () => unknown>;
export type NativeNote = (level: "info" | "warn", message: string) => void;

/** Literal paths, relative to this file: Bun embeds each module in the compiled binary. */
export const NATIVE_LOADERS: NativeLoaders = {
	"platform/darwin/dialog.ts": () =>
		require("../node_modules/crust/src/platform/darwin/dialog.ts"),
	"platform/darwin/keychain.ts": () =>
		require("../node_modules/crust/src/platform/darwin/keychain.ts"),
	"platform/darwin/menu-api.ts": () =>
		require("../node_modules/crust/src/platform/darwin/menu-api.ts"),
	"platform/darwin/notifications.ts": () =>
		require("../node_modules/crust/src/platform/darwin/notifications.ts"),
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
