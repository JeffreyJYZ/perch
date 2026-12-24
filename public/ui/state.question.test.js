// The question fold: one pending question in view state, cleared on resolve or reset.
import { expect, test } from "bun:test";
import { mount } from "./state.js";

function store() {
	const ctx = {
		subscribe() {},
		emit() {},
	};
	return mount({}, ctx);
}

const asked = (seq, id = "q1") => ({
	seq,
	type: "question",
	question: { id, text: "Which one?", options: ["A", "B"] },
});

test("a question event stores id, text and options and advances the cursor", () => {
	const state = store();
	state.apply(asked(3));
	expect(state.question).toEqual({ id: "q1", text: "Which one?", options: ["A", "B"] });
	expect(state.cursor).toBe(3);
});

test("question-resolved clears the card even when its id differs", () => {
	const state = store();
	state.apply(asked(3));
	state.apply({ seq: 4, type: "question-resolved", id: "q1", answer: "A" });
	expect(state.question).toBe(null);
});

test("reset clears a pending question alongside the other turn state", () => {
	const state = store();
	state.apply(asked(3));
	state.reset([], 9);
	expect(state.question).toBe(null);
	expect(state.cursor).toBe(9);
});

test("applyEvents folds several question events into the last one", () => {
	const state = store();
	state.applyEvents([asked(3, "first"), asked(4, "second")]);
	expect(state.question.id).toBe("second");
});
