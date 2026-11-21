// The goal line reads { goal, paused } from session.goal and paints the flag back
// into a Paused marker and a Pause/Resume control. No app launch, no real bridge.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { find, make } from "./test-dom.js";
import { GOAL_MARKER, GOAL_PAUSE, mount } from "./goal-line.js";

let savedDocument;
beforeEach(() => {
	savedDocument = globalThis.document;
	globalThis.document = {
		head: make("head"),
		createElement: make,
		getElementById: () => make("link"),
	};
});
afterEach(() => {
	globalThis.document = savedDocument;
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness(answer) {
	const root = make("div");
	const textarea = make("textarea");
	const form = make("form");
	form.append(textarea);
	root.append(form);
	const calls = [];
	const ctx = {
		state: { activeId: "s1" },
		invoke(name, args) {
			calls.push({ name, args });
			return Promise.resolve({ ok: true, ...answer() });
		},
		subscribe() {},
	};
	const ui = mount(root, ctx, textarea);
	return { ui, calls, form, textarea };
}

test("a paused goal renders Paused, shows Resume, and Resume calls op resume", async () => {
	let stored = { goal: "Hold this", paused: true };
	const { ui, calls } = harness(() => stored);
	await settle();
	expect(ui.label.textContent).toBe("Goal · Hold this");
	expect(find(ui.line, GOAL_MARKER)?.textContent).toBe("Paused");
	expect(ui.marker.hidden).toBe(false);
	expect(find(ui.line, GOAL_PAUSE)?.textContent).toBe("Resume");
	expect(ui.pause.getAttribute("aria-pressed")).toBe("true");

	stored = { goal: "Hold this", paused: false };
	ui.pause.click();
	await settle();
	expect(calls.at(-1)).toEqual({ name: "session.goal", args: { id: "s1", op: "resume" } });
	expect(ui.marker.hidden).toBe(true);
	expect(ui.pause.textContent).toBe("Pause");
	expect(ui.pause.getAttribute("aria-pressed")).toBe("false");
});

test("an unpaused goal shows Pause and the control sends op pause", async () => {
	let stored = { goal: "Run free", paused: false };
	const { ui, calls } = harness(() => stored);
	await settle();
	expect(ui.marker.hidden).toBe(true);
	expect(ui.pause.textContent).toBe("Pause");

	stored = { goal: "Run free", paused: true };
	ui.pause.click();
	await settle();
	expect(calls.at(-1)).toEqual({ name: "session.goal", args: { id: "s1", op: "pause" } });
	expect(ui.marker.hidden).toBe(false);
	expect(ui.pause.textContent).toBe("Resume");
});

test("Edit-then-set clears the marker because set answers paused false", async () => {
	let stored = { goal: "Old", paused: true };
	const { ui, calls } = harness(() => stored);
	await settle();
	ui.edit.click();
	expect(ui.pause.hidden).toBe(true);
	ui.input.value = "New";
	stored = { goal: "New", paused: false };
	ui.input.fire("keydown", { key: "Enter" });
	await settle();
	expect(calls.at(-1)).toEqual({
		name: "session.goal",
		args: { id: "s1", op: "set", text: "New" },
	});
	expect(ui.label.textContent).toBe("Goal · New");
	expect(ui.marker.hidden).toBe(true);
	expect(ui.pause.textContent).toBe("Pause");
});

test("with no goal the whole line, marker and control stay hidden", async () => {
	const { ui, calls } = harness(() => ({ goal: null, paused: false }));
	await settle();
	expect(ui.line.hidden).toBe(true);
	expect(ui.marker.hidden).toBe(true);
	ui.pause.click();
	expect(calls).toHaveLength(1); // only the mount-time get
});
