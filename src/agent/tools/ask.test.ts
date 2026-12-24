import { expect, test } from "bun:test";
import type { Question } from "../../protocol.ts";
import type { EventInput } from "../loop/events.ts";
import { ALREADY_WAITING, bindQuestions, CANCELLED, QuestionHub } from "../question.ts";
import type { ToolContext, ToolResult } from "./types.ts";
import { ASK_NAME, createAskTool, MAX_OPTION_CHARS } from "./ask.ts";

function bindFirstQuestion() {
	let announce!: (question: Question) => void;
	const first = new Promise<Question>((resolve) => {
		announce = resolve;
	});
	const hub = new QuestionHub({
		emit(_session: string, input: EventInput) {
			if (input.type === "question") announce(input.question);
		},
	});
	bindQuestions(hub);
	return { hub, first };
}

function run(args: unknown, ctx: Partial<ToolContext> = {}): Promise<ToolResult> {
	const tool = createAskTool();
	if (!tool.execute) throw new Error("ask has no executor");
	return Promise.resolve(
		tool.execute(
			{ id: "c1", name: ASK_NAME, args: JSON.stringify(args) },
			{ signal: new AbortController().signal, worktree: "/tmp/wt", session: "s1", ...ctx },
		),
	);
}

test("the tool returns the chosen option", async () => {
	const { hub, first } = bindFirstQuestion();
	const pending = run({ text: "Which colour?", options: ["red", "blue"] });
	const question = await first;
	expect(question.text).toBe("Which colour?");
	expect(question.options).toEqual(["red", "blue"]);
	expect(hub.answer(question.id, "blue")).toBe(true);
	expect(await pending).toEqual({ output: "blue" });
});

test("aborting the call rejects the pending question as a failed result", async () => {
	bindFirstQuestion();
	const controller = new AbortController();
	const pending = run({ text: "Wait" }, { signal: controller.signal });
	await Bun.sleep(0);
	controller.abort();
	expect(await pending).toEqual({ output: CANCELLED, failed: true });
});

test("the tool surfaces the second-ask refusal", async () => {
	const { hub, first } = bindFirstQuestion();
	const pending = run({ text: "first" });
	const question = await first;
	const second = await run({ text: "second" });
	expect(second).toEqual({ output: ALREADY_WAITING, failed: true });
	hub.answer(question.id, "ok");
	expect(await pending).toEqual({ output: "ok" });
});

test("a single option and an overlong option are refused", async () => {
	bindFirstQuestion();
	expect(await run({ text: "q", options: ["only"] })).toEqual({
		output: "ask needs 2 to 4 options",
		failed: true,
	});
	expect(await run({ text: "q", options: ["a", "x".repeat(MAX_OPTION_CHARS + 1)] })).toEqual({
		output: "ask option 2 exceeds 80 characters",
		failed: true,
	});
});
