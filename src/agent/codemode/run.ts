/**
 * Parent side of code mode. Spawns one worker per program, answers its read-only tool calls,
 * and terminates the worker on a wall-clock deadline so awaited infinite loops die too.
 */
import { Worker } from "node:worker_threads";
import type { ToolContext } from "../tools/types.ts";
import type { ToolExecutor } from "../tools/types.ts";
import { BRIDGED_TOOLS, messageOf } from "./shared.ts";
import type { RunResult, WorkerReply, WorkerRequest } from "./shared.ts";
import { WORKER_SOURCE } from "./worker-source.ts";

const KILL_GRACE_MS = 100;

interface RunnerOptions {
	code: string;
	timeoutMs: number;
	tools: ToolExecutor;
	ctx: ToolContext;
}

async function answerCall(
	worker: Worker,
	call: Extract<WorkerRequest, { type: "call" }>,
	options: RunnerOptions,
	finished: () => boolean,
): Promise<void> {
	const reply = (value: WorkerReply): void => {
		if (!finished()) worker.postMessage(value);
	};
	if (!BRIDGED_TOOLS.includes(call.name as (typeof BRIDGED_TOOLS)[number])) {
		reply({
			type: "result",
			id: call.id,
			error: `tools.${call.name} is not available in code mode; allowed: ${BRIDGED_TOOLS.join(", ")}`,
		});
		return;
	}
	try {
		const result = await options.tools.call(
			{ id: `cm-${call.id}`, name: call.name, args: JSON.stringify(call.args ?? {}) },
			options.ctx,
		);
		if (finished()) return;
		let value: unknown = result.output;
		try {
			value = JSON.parse(result.output);
		} catch {
			// Non-JSON tool output crosses the bridge as a plain string.
		}
		if (result.failed) {
			const reason =
				value !== null && typeof value === "object" && "reason" in value
					? String((value as { reason: unknown }).reason)
					: result.output;
			reply({ type: "result", id: call.id, error: reason });
		} else {
			reply({ type: "result", id: call.id, value });
		}
	} catch (error) {
		reply({ type: "result", id: call.id, error: messageOf(error) });
	}
}

/** Resolves once, whether the program finished, threw, was cancelled, or was killed. */
export function runCode(options: RunnerOptions): Promise<RunResult> {
	return new Promise((resolve) => {
		let done = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const worker = new Worker(WORKER_SOURCE, {
			eval: true,
			workerData: { code: options.code, timeoutMs: options.timeoutMs },
		} as ConstructorParameters<typeof Worker>[1]);

		const finish = (result: RunResult): void => {
			if (done) return;
			done = true;
			if (timer !== undefined) clearTimeout(timer);
			options.ctx.signal.removeEventListener("abort", onAbort);
			void worker.terminate().catch(() => undefined);
			resolve(result);
		};
		const onAbort = (): void => finish({ reason: "execute cancelled" });
		options.ctx.signal.addEventListener("abort", onAbort, { once: true });

		// One surface for both deadline paths: the vm's own limit and the parent's kill timer.
		const timeoutResult = (): RunResult => ({
			timedOut: true,
			reason: `execute exceeded the ${options.timeoutMs}ms timeout; worker terminated`,
		});

		timer = setTimeout(() => {
			finish(timeoutResult());
		}, options.timeoutMs + KILL_GRACE_MS);

		worker.on("message", (message: WorkerRequest) => {
			if (done) return;
			if (message?.type === "call") {
				void answerCall(worker, message, options, () => done);
			} else if (message?.type === "done") {
				finish({ serialised: message.serialised });
			} else if (message?.type === "error") {
				finish(
					message.timedOut
						? timeoutResult()
						: { reason: message.reason, line: message.line },
				);
			}
		});
		worker.on("error", (error) => finish({ reason: `execute worker failed: ${messageOf(error)}` }));
		worker.on("exit", () => finish({ reason: "execute worker exited before answering" }));
	});
}
