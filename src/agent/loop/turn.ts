/** One prompt, one turn: capped rounds, a closing report, and exactly one finish. */
import type { Item, ModelInfo } from "../../protocol.ts";
import { listModels } from "../provider.ts";
import type { PermissionGate } from "../permission.ts";
import type { ToolExecutor } from "../tools/types.ts";
import { compactMessages, takeForcedCompact } from "./compact.ts";
import type { SessionBus } from "./events.ts";
import { assistantWithTools, itemsToMessages, STEP_LIMIT } from "./messages.ts";
import { round, type Stream, type Wire } from "./round.ts";
import { runToolCalls } from "./tools.ts";
import { meterTurn } from "./usage.ts";

export const MAX_ROUNDS = 12;

export interface TurnDeps {
	session: string;
	worktree: string;
	text: string;
	items: Item[];
	wire: () => Wire;
	stream: Stream;
	tools: ToolExecutor;
	gate: PermissionGate;
	bus: SessionBus;
	signal: AbortSignal;
	finish: (cancelled: boolean) => void;
	maxRounds?: number;
	/** A known window skips the listing. Tests inject one or `listModels`; short turns skip both. */
	contextWindow?: number;
	listModels?: (wire: Wire) => Promise<ModelInfo[]>;
}

export async function runTurn(deps: TurnDeps): Promise<void> {
	const reportUsage = meterTurn(deps);
	const messages = itemsToMessages(deps.items);
	messages.push({ role: "user", content: deps.text });
	deps.bus.emit(deps.session, { type: "item", item: { kind: "user", text: deps.text } });

	// Fold before the first request, never mid-turn: one fold, one note, recent tail untouched.
	// Only a bare first prompt skips the listing: there is no earlier exchange to fold yet.
	const forced = takeForcedCompact(deps.session);
	let contextWindow = deps.contextWindow;
	if (!forced && contextWindow === undefined && messages.length > 1) {
		try {
			const current = deps.wire();
			const listed = await (deps.listModels ?? listModels)(current);
			contextWindow = listed.find((entry) => entry.id === current.model)?.context;
		} catch {
			// No listing means no stated window; forced folds still proceed below.
		}
	}
	if (forced || (contextWindow !== undefined && contextWindow > 0)) {
		const folded = compactMessages(messages, { contextWindow, force: forced });
		if (folded.happened) {
			messages.splice(0, messages.length, ...folded.messages);
			if (!forced) deps.bus.emit(deps.session, { type: "note", text: folded.note });
		}
	}

	let finished = false;
	const finish = (cancelled: boolean): void => {
		if (finished) return;
		finished = true;
		deps.finish(cancelled);
	};
	const cap = deps.maxRounds ?? MAX_ROUNDS;
	try {
		for (let index = 0; index < cap; index++) {
			if (deps.signal.aborted) break;
			const result = await round({
				wire: deps.wire(),
				messages,
				tools: deps.tools.specs(),
				stream: deps.stream,
				signal: deps.signal,
				bus: deps.bus,
				session: deps.session,
				id: `round-${index + 1}`,
			});
			if (deps.signal.aborted) break;
			if (result.calls.length === 0) return finish(false);
			messages.push(assistantWithTools(result.text, result.calls));
			await runToolCalls({
				calls: result.calls,
				tools: deps.tools,
				gate: deps.gate,
				session: deps.session,
				worktree: deps.worktree,
				signal: deps.signal,
				bus: deps.bus,
				messages,
			});
		}
		if (!deps.signal.aborted) {
			deps.bus.emit(deps.session, {
				type: "note",
				text: "step limit reached; asking for a written report",
			});
			messages.push({ role: "user", content: STEP_LIMIT });
			await round({
				wire: deps.wire(),
				messages,
				tools: [],
				stream: deps.stream,
				signal: deps.signal,
				bus: deps.bus,
				session: deps.session,
				id: "report",
			});
		}
	} catch (error) {
		if (!deps.signal.aborted) {
			const text = error instanceof Error ? error.message : String(error);
			deps.bus.emit(deps.session, { type: "note", text: `turn failed: ${text}` });
		}
	} finally {
		// One report per turn, before the status idle that closes the stream.
		await reportUsage();
		finish(deps.signal.aborted);
	}
}
