// The three repair handlers, split out of rpc.ts by responsibility so the registration
// file stays a registry under the 200-line cap. Behaviour and refusal sentences are unchanged.
import { redo, restore } from "../agent/git/restore.ts";
import { compactSession, type CompactSessionDeps } from "../agent/loop/compact.ts";
import type { AgentLoop } from "../agent/loop.ts";

type Args = Record<string, unknown>;
type Handler = (args: Args) => unknown | Promise<unknown>;

export type RepairCommands = "compact" | "undo" | "redo";

function idOf(args: Args): string {
	const value = args.id;
	return typeof value === "string" ? value : "";
}

export function repairCommands(deps: {
	loop: Pick<AgentLoop, "running">;
	compact: Pick<CompactSessionDeps, "open" | "note">;
}): Record<RepairCommands, Handler> {
	return {
		compact: (args) => compactSession(idOf(args), deps.compact),
		undo: async (args) => {
			const id = idOf(args);
			if (!id) return { ok: false, reason: "undo needs a session id" };
			return await restore(id, deps.loop.running(id));
		},
		redo: async (args) => {
			const id = idOf(args);
			if (!id) return { ok: false, reason: "redo needs a session id" };
			return await redo(id, deps.loop.running(id));
		},
	};
}
