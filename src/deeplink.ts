/**
 * `perch://` links. One parser, one queue: a link becomes a ui-state action exactly
 * like a native menu selection, so the page never learns a second path. The OS half
 * (Info.plist registration and AppKit's openURL delivery) exists only in a built
 * bundle; what arrives here is a URL crust's built-in deep-link plugin already holds.
 */
import { deepLink } from "crust/plugin";
import { log } from "./log.ts";
import { push } from "./ui-state.ts";

export const SCHEME = "perch";

export type PerchLink =
	| { kind: "session"; id: string }
	| { kind: "new"; worktree: string };

type Enqueue = (action: string, args?: Record<string, unknown>) => unknown;
type Warn = (line: string) => void;

const warnLog: Warn = (line) => log.warn(line);

function ignored(raw: unknown, warn: Warn): null {
	const shown = typeof raw === "string" ? JSON.stringify(raw) : String(raw);
	warn(`perch: ignored malformed deep link ${shown}`);
	return null;
}

/** Pure parse. A wrong scheme, a missing id or path, or an unknown host is not a link. */
export function parsePerchLink(raw: unknown, warn: Warn = warnLog): PerchLink | null {
	if (typeof raw !== "string" || raw.length === 0) return ignored(raw, warn);
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return ignored(raw, warn);
	}
	if (url.protocol !== `${SCHEME}:`) return ignored(raw, warn);
	const host = url.hostname.toLowerCase();
	if (host === "session") {
		const segment = url.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
		let id: string;
		try {
			id = decodeURIComponent(segment);
		} catch {
			return ignored(raw, warn);
		}
		return id ? { kind: "session", id } : ignored(raw, warn);
	}
	if (host === "new") {
		const worktree = url.searchParams.get("worktree");
		return worktree ? { kind: "new", worktree } : ignored(raw, warn);
	}
	return ignored(raw, warn);
}

/** Parse and park. Both shapes travel the same mailbox the menus use. */
export function enqueuePerchLink(
	raw: unknown,
	enqueue: Enqueue = push,
	warn: Warn = warnLog,
): PerchLink | null {
	const link = parsePerchLink(raw, warn);
	if (!link) return null;
	if (link.kind === "session") enqueue("session.open", { id: link.id });
	else enqueue("session.new", { worktree: link.worktree });
	return link;
}

/**
 * Adopt the launch URL once, before the first page tick. crust fills `deepLink.url()`
 * during `app.run()`; outside a built bundle macOS never delivers one, so this is a no-op.
 */
export function adoptLaunchLink(
	enqueue: Enqueue = push,
	warn: Warn = warnLog,
): PerchLink | null {
	const url = deepLink.url();
	return url ? enqueuePerchLink(url, enqueue, warn) : null;
}
