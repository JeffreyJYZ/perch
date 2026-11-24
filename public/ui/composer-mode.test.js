// Mode is no longer a control in the bar: it owns the input-line prefix and hands
// the overflow menu two rows. The refusal itself is proven in src/agent/tools/mode.test.ts.

import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { PLAN_HINT, mountMode, modeOf } from "./composer-mode.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness(settings = { mode: "build" }) {
	const prefix = make("span");
	const inputWrap = make("div");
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
			state.settings = { ...state.settings, ...args };
			for (const fn of listeners) fn(["settings"]);
			return Promise.resolve(state.settings);
		},
	};
	const ui = mountMode(ctx, prefix, inputWrap);
	return {
		ui, prefix, inputWrap, saved, state,
		emit() { for (const fn of listeners) fn(["settings"]); },
	};
}

test("build is the default: no prefix, two quiet rows, Plan not pressed", () => {
	const { ui, prefix, inputWrap } = harness();
	const rows = ui.rows();
	expect(rows.map((row) => row.label)).toEqual(["Build", "Plan"]);
	expect(rows[0].pressed()).toBe(true);
	expect(rows[1].pressed()).toBe(false);
	expect(prefix.textContent).toBe("");
	expect(prefix.hidden).toBe(true);
	expect(inputWrap.className).not.toContain("has-prefix");
});

test("a saved plan shows one muted prefix inside the input line", () => {
	const { ui, prefix, inputWrap } = harness({ mode: "plan" });
	expect(ui.rows()[1].pressed()).toBe(true);
	expect(prefix.textContent).toBe("plan");
	expect(prefix.hidden).toBe(false);
	expect(inputWrap.className).toContain("has-prefix");
	expect(ui.rows()[1].detail).toBe(PLAN_HINT);
	expect(PLAN_HINT).toBe("PLAN — read-only");
});

test("choosing Plan from the menu persists and paints the prefix", async () => {
	const { ui, saved, prefix } = harness();
	ui.rows()[1].choose();
	await settle();
	expect(saved).toEqual([["settings.save", { mode: "plan" }]]);
	expect(ui.rows()[1].pressed()).toBe(true);
	expect(prefix.textContent).toBe("plan");
	expect(ui.mode()).toBe("plan");
});

test("choosing Build clears the prefix through the same save path", async () => {
	const { ui, saved, prefix } = harness({ mode: "plan" });
	ui.rows()[0].choose();
	await settle();
	expect(saved).toEqual([["settings.save", { mode: "build" }]]);
	expect(prefix.hidden).toBe(true);
	expect(prefix.textContent).toBe("");
});

test("choosing the mode already active saves nothing", async () => {
	const { ui, saved } = harness({ mode: "plan" });
	ui.rows()[1].choose();
	await settle();
	expect(saved).toEqual([]);
});

test("a refused save goes back to the mode still on disk", async () => {
	const prefix = make("span");
	const inputWrap = make("div");
	const ctx = {
		state: { get: () => ({ mode: "build" }) },
		subscribe() {},
		command: () => Promise.reject(new Error("settings.save refused")),
	};
	const ui = mountMode(ctx, prefix, inputWrap);
	ui.rows()[1].choose();
	expect(prefix.textContent).toBe("plan"); // optimistic
	await settle();
	expect(prefix.textContent).toBe(""); // reverted
	expect(ui.mode()).toBe("build");
});

test("the prefix follows a settings view applied by the palette or chord", () => {
	const { ui, saved, state, emit, prefix } = harness();
	state.settings = { ...state.settings, mode: "plan" };
	emit();
	expect(prefix.textContent).toBe("plan");
	expect(ui.mode()).toBe("plan");
	expect(saved).toEqual([]);
	state.settings = { ...state.settings, mode: "build" };
	emit();
	expect(prefix.hidden).toBe(true);
});

test("modeOf never throws on a missing or bad settings object", () => {
	expect(modeOf(undefined)).toBe("build");
	expect(modeOf({})).toBe("build");
	expect(modeOf({ mode: "yolo" })).toBe("build");
	expect(modeOf({ mode: "plan" })).toBe("plan");
});
