import { expect, test } from "bun:test";
import type { EventInput } from "./loop/events.ts";
import { ALREADY_WAITING, bindQuestions, CANCELLED, currentQuestions, QuestionHub } from "./question.ts";

function sink() {
	const events: EventInput[] = [];
	return {
		events,
		emit(_session: string, input: EventInput) {
			events.push(input);
		},
	};
}

const messageOf = async (run: Promise<unknown>): Promise<string> => {
	try {
		await run;
		return "";
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
};

test("ask emits one question event and resolves on answer", async () => {
	const out = sink();
	const hub = new QuestionHub(out);
	const pending = hub.ask("s1", { text: "Pick", options: ["a", "b"] });
	expect(out.events.length).toBe(1);
	const first = out.events[0]!;
	expect(first.type).toBe("question");
	if (first.type !== "question") throw new Error("expected a question event");
	expect(first.question.text).toBe("Pick");
	expect(first.question.options).toEqual(["a", "b"]);
	expect(first.question.id).toBeTruthy();
	expect(hub.answer(first.question.id, "a")).toBe(true);
	expect(await pending).toBe("a");
	expect(out.events.length).toBe(2);
	const resolved = out.events[1]!;
	expect(resolved).toEqual({ type: "question-resolved", id: first.question.id, answer: "a" });
});

test("a second ask refuses while one is pending", async () => {
	const hub = new QuestionHub(sink());
	const pending = hub.ask("s1", { text: "first" });
	const second = await messageOf(hub.ask("s1", { text: "second" }));
	expect(second).toBe("ask: a question is already waiting");
	expect(ALREADY_WAITING).toBe("ask: a question is already waiting");
	// Another session is free to ask at the same time.
	const other = hub.ask("s2", { text: "elsewhere" });
	let otherRejected = false;
	void other.catch(() => {
		otherRejected = true;
	});
	await Promise.resolve();
	expect(otherRejected).toBe(false);
	hub.cancel("s1");
	hub.cancel("s2");
	await Promise.allSettled([pending, other]);
});

test("an unknown id has no pending question to answer", () => {
	const hub = new QuestionHub(sink());
	expect(hub.answer("missing", "x")).toBe(false);
});

test("cancel rejects the pending promise and reports the reason", async () => {
	const out = sink();
	const hub = new QuestionHub(out);
	const pending = hub.ask("s1", { text: "wait" });
	hub.cancel("s1", "turn cancelled");
	expect(await messageOf(pending)).toBe(CANCELLED);
	expect(out.events[1]).toEqual({
		type: "question-resolved",
		id: "q-1",
		answer: "turn cancelled",
	});
});

test("bindQuestions shares one hub with the tool and the loop", () => {
	const hub = new QuestionHub(sink());
	bindQuestions(hub);
	expect(currentQuestions()).toBe(hub);
});
