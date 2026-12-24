/** The loop's page-facing shapes, kept here so loop.ts stays inside the file cap. */
import type { Attachment, Item } from "../../protocol.ts";
import type { PermissionGate } from "../permission.ts";
import type { ToolExecutor } from "../tools/types.ts";
import type { SessionBus } from "./events.ts";
import type { Delivery } from "./queue.ts";
import type { Stream, Wire } from "./round.ts";
import type { SessionReference } from "./turn.ts";

export interface LoopDeps {
	bus: SessionBus;
	gate: PermissionGate;
	tools: ToolExecutor;
	stream: Stream;
	wire: () => Wire;
	maxRounds?: number;
	/** Reopen a session before a queued turn starts, so it sees the turn that just ended. */
	prepare?: (session: string) => { worktree: string; items: Item[] };
}

export interface PromptArgs {
	session: string;
	text: string;
	worktree: string;
	items: Item[];
	attachments?: Attachment[];
	delivery?: Delivery;
	references?: SessionReference[];
}

export interface PromptResult {
	ok: true;
	queued: boolean;
	position?: number;
}
