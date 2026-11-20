/**
 * The one prompt path. A typed prompt, an HTTP prompt and a due schedule entry all land here,
 * so tools, approvals, cancellation and the pre-turn snapshot apply to every one of them.
 */
import { capture } from "../agent/git/snapshot.ts";
import type { SessionBus } from "../agent/loop/events.ts";
import type { AgentLoop } from "../agent/loop.ts";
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

export async function promptCommand(args: Args, deps: PromptDeps): Promise<true> {
	const id = text(args, "id");
	const prompt = text(args, "text");
	const attachments = attachmentsFrom(args.attachments);
	const { meta, items } = sessions.open(id);
	if (items.length === 0) sessions.rename(id, firstLine(prompt));
	// The snapshot is a git tree object captured before the turn can touch the worktree.
	const snap = await capture(meta.worktree, id);
	if (!snap.ok) deps.bus.emit(id, { type: "note", text: snap.reason });
	deps.loop.prompt({ session: id, text: prompt, worktree: meta.worktree, items, attachments });
	return true;
}
