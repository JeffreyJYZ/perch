// The control is a healthy page module: no app launch, no bridge. It states the mode
// and saves it; the refusal itself is proven in src/agent/tools/mode.test.ts.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { find, make } from "./test-dom.js";
import { PLAN_HINT, mount, modeOf } from "./composer-mode.js";

let savedDocument;
beforeEach(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterEach(() => {
	globalThis.document = savedDocument;
});

function harness(settings = { mode: "build" }) {
	const foot = make("div");
	const saved = [];
	const listeners = new Set();
	const state = { settings };
	const ctx = {
		state: { get: (key) => state[key] },
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		command(name, args) {
			saved.push([name, args]);
			// What commands.js does with a settings.save answer.
			state.settings = { ...state.settings, ...args };
			for (const fn of listeners) fn(["settings"]);
			return Promise.resolve(state.settings);
		},
	};
	const ui = mount(foot, ctx);
	return {
		ui, foot, saved, state,
		emit() { for (const fn of listeners) fn(["settings"]); },
	};
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test("build is the default: Build pressed, Plan not, no hint", () => {
	const { ui } = harness();
	expect(ui.buttons.map((button) => button.textContent)).toEqual(["Build", "Plan"]);
	expect(ui.buttons[0].getAttribute("aria-pressed")).toBe("true");
	expect(ui.buttons[1].getAttribute("aria-pressed")).toBe("false");
	expect(ui.hint.hidden).toBe(true);
	expect(ui.group.getAttribute("role")).toBe("group");
});

test("a saved plan paints Plan active and shows the read-only hint", () => {
	const { ui } = harness({ mode: "plan" });
	expect(ui.buttons[0].getAttribute("aria-pressed")).toBe("false");
	expect(ui.buttons[1].getAttribute("aria-pressed")).toBe("true");
	expect(ui.hint.hidden).toBe(false);
	expect(ui.hint.textContent).toBe(PLAN_HINT);
	expect(PLAN_HINT).toBe("PLAN — read-only");
});

test("clicking Plan persists through settings.save and paints the hint", async () => {
	const { ui, saved } = harness();
	ui.buttons[1].click();
	await settle();
	expect(saved).toEqual([["settings.save", { mode: "plan" }]]);
	expect(ui.buttons[1].getAttribute("aria-pressed")).toBe("true");
	expect(ui.hint.hidden).toBe(false);
	expect(ui.mode()).toBe("plan");
});

test("clicking Build clears it again through the same save path", async () => {
	const { ui, saved } = harness({ mode: "plan" });
	ui.buttons[0].click();
	await settle();
	expect(saved).toEqual([["settings.save", { mode: "build" }]]);
	expect(ui.buttons[0].getAttribute("aria-pressed")).toBe("true");
	expect(ui.hint.hidden).toBe(true);
});

test("clicking the mode already active saves nothing", async () => {
	const { ui, saved } = harness({ mode: "plan" });
	ui.buttons[1].click();
	await settle();
	expect(saved).toEqual([]);
});

test("a refused save goes back to the mode still on disk", async () => {
	const foot = make("div");
	const ctx = {
		state: { get: () => ({ mode: "build" }) },
		subscribe() {},
		command: () => Promise.reject(new Error("settings.save refused")),
	};
	const ui = mount(foot, ctx);
	ui.buttons[1].click();
	expect(ui.buttons[1].getAttribute("aria-pressed")).toBe("true"); // optimistic
	await settle();
	expect(ui.buttons[0].getAttribute("aria-pressed")).toBe("true"); // reverted
	expect(ui.hint.hidden).toBe(true);
});

test("the control follows a settings view applied by the palette or chord", () => {
	const { ui, saved, state, emit } = harness();
	state.settings = { ...state.settings, mode: "plan" };
	emit();
	expect(ui.buttons[1].getAttribute("aria-pressed")).toBe("true");
	expect(ui.hint.hidden).toBe(false);
	expect(ui.mode()).toBe("plan");
	expect(saved).toEqual([]); // the cycle saved once; the control saved nothing twice
	state.settings = { ...state.settings, mode: "build" };
	emit();
	expect(ui.buttons[0].getAttribute("aria-pressed")).toBe("true");
	expect(ui.hint.hidden).toBe(true);
});

test("mount puts the control at the head of the composer foot", () => {
	const { foot } = harness();
	expect(find(foot, "composer-mode")).not.toBeNull();
	expect(foot.children[0].className).toBe("composer-mode-row");
});

test("modeOf never throws on a missing or bad settings object", () => {
	expect(modeOf(undefined)).toBe("build");
	expect(modeOf({})).toBe("build");
	expect(modeOf({ mode: "yolo" })).toBe("build");
	expect(modeOf({ mode: "plan" })).toBe("plan");
});
