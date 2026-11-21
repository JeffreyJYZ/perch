/** Turn-side tool dispatch: one card per call, plan-mode refusal, approval, one reply per call. */
import type { Item, ToolMode } from "../../protocol.ts";
import { PermissionGate } from "../permission.ts";
import { isMutatingTool, planRefusal } from "../tools/mode.ts";
import { parseArgs, type ToolCall, type ToolExecutor } from "../tools/types.ts";
import type { SessionBus } from "./events.ts";
import { toolResult } from "./messages.ts";

export interface ToolTurnDeps {
	calls: ToolCall[];
	tools: ToolExecutor;
	gate: PermissionGate;
	session: string;
	worktree: string;
	signal: AbortSignal;
	bus: SessionBus;
	messages: unknown[];
	/** The composer mode read at the start of this round; plan refuses every mutating call. */
	mode: ToolMode;
}

type Status = "running" | "ok" | "failed" | "refused";

function card(deps: ToolTurnDeps, call: ToolCall, status: Status, output: string, target?: string, preview?: string): void {
	const item: Item = { kind: "tool", id: call.id, name: call.name, status, output };
	if (target !== undefined) item.target = target;
	if (preview !== undefined) item.preview = preview;
	deps.bus.emit(deps.session, { type: "item", item });
}

function describe(deps: ToolTurnDeps, call: ToolCall): { target?: string; preview?: string } {
	const info = deps.tools.describe(call.name);
	if (!info) return {};
	try {
		const args = parseArgs(call.args);
		return { target: info.target?.(args), preview: info.preview?.(args) };
	} catch {
		return {};
	}
}

/** Every emitted call is answered, including a rejected or malformed one. */
export async function runToolCalls(deps: ToolTurnDeps): Promise<void> {
	for (const call of deps.calls) {
		if (deps.signal.aborted) return;
		const { target, preview } = describe(deps, call);
		card(deps, call, "running", "", target, preview);
		// Enforced here, where tools run: Plan refuses before an approval card is drawn, and
		// the refusal is the tool result the model reads on its next round.
		if (deps.mode === "plan" && isMutatingTool(call.name)) {
			const refusal = planRefusal(call.name);
			card(deps, call, "refused", refusal, target, preview);
			deps.messages.push(toolResult(call.id, refusal));
			continue;
		}
		const info = deps.tools.describe(call.name);
		let decision: "once" | "session" | "reject" = "once";
		if (info?.needsApproval && !deps.gate.allowed(deps.session, call.name)) {
			decision = await deps.gate.ask(deps.session, {
				id: call.id,
				tool: call.name,
				target,
				preview,
			});
		}
		if (deps.signal.aborted || decision === "reject") {
			card(deps, call, "refused", "the user refused this call", target, preview);
			deps.messages.push(toolResult(call.id, "the user refused this call"));
			continue;
		}
		try {
			const result = await deps.tools.call(call, {
				signal: deps.signal,
				worktree: deps.worktree,
				session: deps.session,
			});
			card(deps, call, result.failed ? "failed" : "ok", result.output, target, preview);
			deps.messages.push(toolResult(call.id, result.output));
		} catch (error) {
			const output = error instanceof Error ? error.message : String(error);
			card(deps, call, "failed", output, target, preview);
			deps.messages.push(toolResult(call.id, `tool failed: ${output}`));
		}
	}
}
