// Question dock at the state seam. No app, no network: a small DOM records the one dock
// above the composer and a fake bridge records question.answer calls.
import { expect, test } from "bun:test";
import { all, make } from "./test-dom.js";
import { mount } from "./question-dock.js";

function seat(question = null) {
	const savedDocument = globalThis.document;
	const composer = make("div");
	const main = make("main");
	main.append(composer);
	composer.parentNode = main; // app.js inserts before composer.parentNode
	const listeners = {};
	globalThis.document = {
		head: make("head"),
		createElement: make,
		getElementById: (id) => (id === "composer" ? composer : null),
		addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
		fire(type, event = {}) {
			for (const fn of listeners[type] ?? []) fn({ preventDefault() {}, stopPropagation() {}, ...event });
		},
	};
	const calls = [];
	const subscribers = new Set();
	const state = { question };
	const ctx = {
		state,
		invoke: async (name, args) => { calls.push([name, args]); return undefined; },
		subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
		emit() { for (const fn of Array.from(subscribers)) fn(); },
	};
	return {
		main,
		ctx,
		state,
		calls,
		doc: globalThis.document,
		restore() { globalThis.document = savedDocument; },
	};
}

test("a question draws one labelled region with one real button per option", () => {
	const s = seat({ id: "q1", text: "Pick one", options: ["A", "B", "C"] });
	try {
		expect(mount(s.ctx)).not.toBeNull();
		const docks = all(s.main, "question-dock");
		expect(docks).toHaveLength(1);
		expect(docks[0].getAttribute("role")).toBe("region");
		expect(docks[0].getAttribute("aria-label")).toBe("Question");
		const buttons = all(s.main, "question-dock-option");
		expect(buttons).toHaveLength(3);
		expect(buttons.map((button) => button.textContent)).toEqual(["A", "B", "C"]);
		expect(buttons.every((button) => button.type === "button")).toBe(true);
		expect(all(s.main, "question-dock-text")[0].textContent).toBe("Pick one");
	} finally {
		s.restore();
	}
});

test("choosing one option answers once and disables every further click", async () => {
	const s = seat({ id: "q1", text: "Pick", options: ["A", "B"] });
	try {
		mount(s.ctx);
		const buttons = all(s.main, "question-dock-option");
		buttons[0].click();
		buttons[0].click();
		buttons[1].click();
		expect(s.calls).toEqual([["question.answer", { id: "q1", answer: "A" }]]);
		expect(buttons.every((button) => button.disabled)).toBe(true);
		expect(all(s.main, "question-dock-input")[0].disabled).toBe(true);
		await Bun.sleep(0);
		expect(s.calls).toHaveLength(1);
	} finally {
		s.restore();
	}
});

test("a resolved event removes the dock from the DOM", () => {
	const s = seat({ id: "q1", text: "Pick", options: ["A"] });
	try {
		mount(s.ctx);
		expect(all(s.main, "question-dock")).toHaveLength(1);
		s.state.question = null;
		s.ctx.emit();
		expect(all(s.main, "question-dock")).toHaveLength(0);
	} finally {
		s.restore();
	}
});

test("a second question updates the one dock rather than stacking another", () => {
	const s = seat({ id: "q1", text: "First", options: ["A"] });
	try {
		mount(s.ctx);
		s.state.question = { id: "q2", text: "Second", options: ["B", "C"] };
		s.ctx.emit();
		expect(all(s.main, "question-dock")).toHaveLength(1);
		expect(all(s.main, "question-dock-text")[0].textContent).toBe("Second");
		expect(all(s.main, "question-dock-option")).toHaveLength(2);
	} finally {
		s.restore();
	}
});

test("Escape hides without answering; a new question brings the dock back", () => {
	const s = seat({ id: "q1", text: "Pick", options: ["A"] });
	try {
		mount(s.ctx);
		s.doc.fire("keydown", { key: "Escape" });
		expect(all(s.main, "question-dock")).toHaveLength(0);
		expect(s.calls).toEqual([]);
		s.ctx.emit();
		expect(all(s.main, "question-dock")).toHaveLength(0);
		s.state.question = { id: "q2", text: "Next", options: ["B"] };
		s.ctx.emit();
		expect(all(s.main, "question-dock")).toHaveLength(1);
	} finally {
		s.restore();
	}
});

test("Enter and Send answer with the typed text, once", async () => {
	const s = seat({ id: "q1", text: "Pick", options: ["A"] });
	try {
		const dock = mount(s.ctx).dock;
		const form = dock.children.find((kid) => kid.tagName === "form");
		const input = all(s.main, "question-dock-input")[0];
		input.value = "custom";
		input.fire("keydown", { key: "Enter" });
		form.fire("submit");
		expect(s.calls).toEqual([["question.answer", { id: "q1", answer: "custom" }]]);
		await Bun.sleep(0);
		expect(s.calls).toHaveLength(1);
	} finally {
		s.restore();
	}
});

test("an IME-confirming Enter does not answer", () => {
	const s = seat({ id: "q1", text: "Pick", options: ["A"] });
	try {
		mount(s.ctx);
		const input = all(s.main, "question-dock-input")[0];
		input.value = "字";
		input.fire("keydown", { key: "Enter", isComposing: true });
		expect(s.calls).toEqual([]);
	} finally {
		s.restore();
	}
});

test("answering clears the question alert", () => {
	const s = seat({ id: "q1", text: "Pick", options: ["A"] });
	let cleared = 0;
	s.ctx.clearQuestionAlert = () => { cleared += 1; };
	try {
		mount(s.ctx);
		all(s.main, "question-dock-option")[0].click();
		expect(cleared).toBe(1);
	} finally {
		s.restore();
	}
});
