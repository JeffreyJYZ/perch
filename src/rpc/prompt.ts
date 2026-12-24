/**
 * The one prompt path. A typed prompt, an HTTP prompt and a due schedule entry all land here,
 * so tools, approvals, cancellation and the pre-turn snapshot apply to every one of them.
 * A prompt for a running session is answered with a queue position, never refused.
 */
import { capture } from "../agent/git/snapshot.ts";
import type { SessionBus } from "../agent/loop/events.ts";
import type { AgentLoop, PromptArgs, PromptResult } from "../agent/loop.ts";
import type { SessionReference } from "../agent/loop/turn.ts";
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

/** `@session:<id>` tokens resolve against the live list; unknowns and repeats are dropped. */
export function referencesFrom(text: string): SessionReference[] {
	const ids = new Set<string>();
	for (const match of text.matchAll(/@session:([\w-]+)/g)) ids.add(match[1]!);
	if (ids.size === 0) return [];
	const byId = new Map(sessions.list().map((meta) => [meta.id, meta]));
	const out: SessionReference[] = [];
	for (const id of ids) {
		const meta = byId.get(id);
		if (meta) out.push({ id: meta.id, title: meta.title, worktree: meta.worktree });
	}
	return out;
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
	const refs = referencesFrom(prompt);
	if (refs.length) call.references = refs;
	if (args.delivery === "queue") call.delivery = "queue";
	const result: PromptResult = deps.loop.prompt(call);
	// An immediate turn keeps the old `true` answer; only a queued prompt carries a position.
	return result.queued ? result : true;
}

/** List or edit a session's queued prompts. Every mutation answers with the redrawn items. */
export function queueCommand(args: Args, deps: PromptDeps): { ok: true; items: QueueItem[] } {
	const id = text(args, "id");
	if (args.op === "remove") return { ok: true, items: deps.loop.queueRemove(id, args.at) };
	if (args.op === "move") return { ok: true, items: deps.loop.queueMove(id, args.from, args.to) };
	if (args.op === "steer") return { ok: true, items: deps.loop.queueSteer(id, args.at) };
	if (args.op === "restore") {
		return {
			ok: true,
			items: deps.loop.queueRestore(id, args.at, args.text, args.delivery),
		};
	}
	return { ok: true, items: deps.loop.queueItems(id) };
}
