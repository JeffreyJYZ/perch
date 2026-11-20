/**
 * The one prompt path. A typed prompt, an HTTP prompt and a due schedule entry all land here,
 * so tools, approvals, cancellation and the pre-turn snapshot apply to every one of them.
 * A prompt for a running session is answered with a queue position, never refused.
 */
import { capture } from "../agent/git/snapshot.ts";
import type { SessionBus } from "../agent/loop/events.ts";
import type { AgentLoop, PromptArgs, PromptResult } from "../agent/loop.ts";
import type { QueueItem } from "../agent/loop/queue.ts";
import { attachmentsFrom } from "./attachments.ts";
import * as sessions from "../store/session.ts";

type Args = Record<string, unknown>;

export interface PromptDeps {
	bus: SessionBus;
	loop: AgentLoop;
}

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

function firstLine(value: string): string {
	return value.split(/\r?\n/, 1)[0]?.trim().slice(0, 120) || "(untitled)";
}

export async function promptCommand(args: Args, deps: PromptDeps): Promise<true | PromptResult> {
	const id = text(args, "id");
	const prompt = text(args, "text");
	const attachments = attachmentsFrom(args.attachments);
	const { meta, items } = sessions.open(id);
	if (items.length === 0) sessions.rename(id, firstLine(prompt));
	// The snapshot is a git tree object captured before the turn can touch the worktree.
	const snap = await capture(meta.worktree, id);
	if (!snap.ok) deps.bus.emit(id, { type: "note", text: snap.reason });
	const call: PromptArgs = { session: id, text: prompt, worktree: meta.worktree, items, attachments };
	if (args.delivery === "queue") call.delivery = "queue";
	const result: PromptResult = deps.loop.prompt(call);
	// An immediate turn keeps the old `true` answer; only a queued prompt carries a position.
	return result.queued ? result : true;
}

/** List or remove a session's queued prompts. Removal answers with the redrawn items. */
export function queueCommand(args: Args, deps: PromptDeps): { ok: true; items: QueueItem[] } {
	const id = text(args, "id");
	if (args.op === "remove") return { ok: true, items: deps.loop.queueRemove(id, args.at) };
	return { ok: true, items: deps.loop.queueItems(id) };
}
