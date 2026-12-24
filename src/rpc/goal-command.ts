// session.goal's handler, split out of rpc/extra.ts so the registration file stays
// under the line cap. Every answer carries { ok, goal, paused }; a legacy string
// goal reads back as unpaused.

import * as goal from "../store/goal.ts";

type Args = Record<string, unknown>;

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

export function goalCommand(args: Args): unknown {
	const id = text(args, "id");
	if (!id) throw new Error("session.goal needs a session id");
	const op = text(args, "op");
	if (op === "set") {
		const value = text(args, "text").trim();
		if (!value) throw new Error("goal text is empty");
		const stored = goal.set(id, value);
		return { ok: true, goal: stored.text, paused: stored.paused };
	}
	if (op === "clear") {
		goal.clear(id);
		return { ok: true, goal: null, paused: false };
	}
	if (op === "pause" || op === "resume") {
		const stored = goal.pause(id, op === "pause");
		if (!stored) throw new Error(`no goal to ${op}`);
		return { ok: true, goal: stored.text, paused: stored.paused };
	}
	const stored = goal.get(id);
	return { ok: true, goal: stored?.text ?? null, paused: stored?.paused ?? false };
}
