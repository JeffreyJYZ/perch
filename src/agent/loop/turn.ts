/** One prompt, one turn: capped rounds, a closing report, and exactly one finish. */
import { visionRefusal, type Attachment, type Item, type ModelInfo, type ToolMode } from "../../protocol.ts";
import { read as readSettings } from "../../store/settings.ts";
import { get as readGoal } from "../../store/goal.ts";
import { makeApprovalRule, withApprovalRule, type ApprovalPermissions } from "./approvals.ts";
import { listModels } from "../provider.ts";
import type { PermissionGate } from "../permission.ts";
import type { ToolExecutor } from "../tools/types.ts";
import { compactMessages, takeForcedCompact } from "./compact.ts";
import type { SessionBus } from "./events.ts";
import { assistantWithTools, itemsToMessages, userMessage, STEP_LIMIT } from "./messages.ts";
import { round, type Stream, type Wire } from "./round.ts";
import { runToolCalls } from "./tools.ts";
import { meterTurn } from "./usage.ts";

export const MAX_ROUNDS = 12;

/** A session the prompt referenced by `@session:<id>`, resolved before the turn starts. */
export interface SessionReference {
	id: string;
	title: string;
	worktree: string;
}

/** One system line naming every referenced session, added after compaction like the goal. */
export function referenceLine(refs: readonly SessionReference[]): string {
	return `Referenced sessions: ${refs.map((r) => `${r.title} (${r.id}) · ${r.worktree}`).join("; ")}`;
}

export interface TurnDeps {
	session: string;
	worktree: string;
	text: string;
	items: Item[];
	attachments?: Attachment[];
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
	/** Injected by tests; the app reads the saved permissions when a tool call needs a decision. */
	permissions?: ApprovalPermissions;
	/** Injected by tests; the app reads the saved composer mode when a call exists. */
	mode?: ToolMode;
	/** Sessions named with `@session:<id>` in the typed prompt; the text itself is untouched. */
	references?: SessionReference[];
}

export async function runTurn(deps: TurnDeps): Promise<void> {
	const reportUsage = meterTurn(deps);
	const attachments = deps.attachments ?? [];
	const messages = itemsToMessages(deps.items);
	const forced = takeForcedCompact(deps.session);
	let contextWindow = deps.contextWindow;
	let model = "";
	let vision: boolean | undefined;
	// One listing answers both questions. Attachments force it even on a first prompt: no byte
	// reaches the wire before the selected model's provider has stated vision support.
	if (attachments.length > 0 || (!forced && contextWindow === undefined && messages.length > 1)) {
		try {
			const current = deps.wire();
			model = current.model;
			const found = (await (deps.listModels ?? listModels)(current)).find(
				(entry) => entry.id === current.model,
			);
			vision = found?.vision;
			contextWindow ??= found?.context;
		} catch {
			// No listing means no stated window and no stated vision.
		}
	}
	if (attachments.length > 0 && vision !== true) {
		deps.bus.emit(deps.session, {
			type: "note",
			text: visionRefusal(model || "the selected model"),
		});
		deps.finish(false);
		return;
	}
	messages.push(userMessage(deps.text, attachments));
	deps.bus.emit(deps.session, { type: "item", item: { kind: "user", text: deps.text } });
	if (attachments.length > 0) {
		// The durable record is a size, never the bytes: base64 cannot leak into an event or a log.
		deps.bus.emit(deps.session, {
			type: "note",
			text: JSON.stringify(
				attachments.map((a) => ({
					name: a.name,
					mediaType: a.mediaType,
					bytes: Buffer.from(a.bytes, "base64").byteLength,
				})),
			),
		});
	}

	// Fold before the first request, never mid-turn: one fold, one note, recent tail untouched.
	// A bare text-only first prompt skips the listing: no earlier exchange to fold yet.
	if (forced || (contextWindow !== undefined && contextWindow > 0)) {
		const folded = compactMessages(messages, { contextWindow, force: forced });
		if (folded.happened) {
			messages.splice(0, messages.length, ...folded.messages);
			if (!forced) deps.bus.emit(deps.session, { type: "note", text: folded.note });
		}
	}

	// The goal is a system line on every request while it is not paused. Added after
	// compaction so a fold rewrites history but never this line, and unshifted so it
	// is the first system message even when the fold inserted its own summary. A
	// paused goal is deliberately omitted entirely — no line, not an empty one.
	// Referenced sessions ride on the same boundary: the fold can rewrite history,
	// never this line either.
	const refs = deps.references ?? [];
	if (refs.length) messages.unshift({ role: "system", content: referenceLine(refs) });
	const goal = readGoal(deps.session);
	if (goal && !goal.paused) messages.unshift({ role: "system", content: `Session goal: ${goal.text}` });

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
			// The rule is read only when a call exists: no tool call, no settings read. It removes
			// the question for approved tools; the real gate still answers every remaining card.
			const saved = readSettings();
			const permissions = deps.permissions ?? saved.permissions;
			await runToolCalls({
				calls: result.calls,
				tools: deps.tools,
				gate: withApprovalRule(deps.gate, makeApprovalRule(permissions)),
				session: deps.session,
				worktree: deps.worktree,
				signal: deps.signal,
				bus: deps.bus,
				messages,
				// Plan is enforced in runToolCalls, on the same round's saved choice.
				mode: deps.mode ?? saved.mode,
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
