/**
 * The backend→page mailbox. crust's bridge is request/response only, so a native menu action
 * parks an action here and the page's slow tick drains it through `ui.state`. `take` clears the
 * queue, so a duplicate tick cannot run the same action twice.
 */
import { effectiveAccent } from "./accent-effective.ts";
import { log } from "./log.ts";
import { effectiveTheme } from "./theme-effective.ts";
import * as settings from "./store/settings.ts";

export interface Action {
	/** Monotonic id; the page dedupes by it so a replayed answer is inert. */
	id: string;
	action: string;
	args?: Record<string, unknown>;
}

export const MAX_PENDING = 20;

let queue: Action[] = [];
let seq = 0;
let warnFn: (line: string) => void = (line) => log.warn(line);

export function setUiStateWarn(fn: (line: string) => void): void {
	warnFn = fn;
}

/** Tests clear the singleton between cases; the app never does. */
export function clear(): void {
	queue = [];
}

export function push(action: string, args: Record<string, unknown> = {}): Action {
	const item: Action = {
		id: `a${++seq}`,
		action,
		...(Object.keys(args).length > 0 ? { args } : {}),
	};
	if (queue.length >= MAX_PENDING) {
		const dropped = queue.shift();
		warnFn(`ui mailbox full; dropped oldest action "${dropped?.action ?? ""}"`);
	}
	queue.push(item);
	return item;
}

/** Returns everything pending and clears the queue in one step. */
export function take(): Action[] {
	const out = queue;
	queue = [];
	return out;
}

export function peek(): readonly Action[] {
	return queue;
}

/** The one page command for the channel plus the two values the tick would otherwise re-fetch. */
export function uiState(): {
	fontSize?: number;
	theme: string;
	accent: string;
	pending: Action[];
} {
	const view = settings.read();
	return {
		fontSize: view.fontSize,
		theme: effectiveTheme(view.theme),
		accent: effectiveAccent(view.accent),
		pending: take(),
	};
}
