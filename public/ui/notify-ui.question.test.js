// Question alert at the notify seam. No app, no network: a fake crust records notices
// and a fake player records the ask tone. The rule mirrors the approval card.
import { expect, test } from "bun:test";
import { createQuestionAlert, mount } from "./notify-ui.js";

function harness({ visibility = "hidden", settings = {} } = {}) {
	const calls = [];
	const warns = [];
	const played = { ask: 0 };
	let shown = visibility;
	const sound = { playAsk() { played.ask += 1; } };
	const crust = {
		async invoke(namespace, command, args) {
			calls.push([namespace, command, args]);
			return undefined;
		},
	};
	const ctx = { state: { settings } };
	const alert = createQuestionAlert({ crust, sound, visibility: () => shown, warn: (line) => warns.push(line) });
	return {
		alert,
		ctx,
		calls,
		warns,
		played,
		notifyCalls: () => calls.filter(([ns, cmd]) => ns === "notification" && cmd === "notify"),
	};
}

const asked = (seq, id = `q${seq}`) => ({
	type: "question",
	seq,
	question: { id, text: "Pick one", options: ["A", "B"] },
});
const resolved = (id) => ({ type: "question-resolved", seq: 99, id });

test("foreground ask plays the tone and posts nothing", async () => {
	const h = harness({ visibility: "visible" });
	h.alert.onEvent(asked(1), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toEqual([]);
});

test("a hidden ask posts one notice titled perch — Needs an answer", async () => {
	const h = harness({ visibility: "hidden" });
	h.alert.onEvent(asked(4), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toEqual([
		["notification", "notify", { title: "perch — Needs an answer", body: "A question is waiting" }],
	]);
});

test("soundOnAsk false gates only the tone; the hidden notice still posts", async () => {
	const h = harness({ visibility: "hidden", settings: { soundOnAsk: false } });
	h.alert.onEvent(asked(1), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(0);
	expect(h.notifyCalls()).toHaveLength(1);
});

test("answering or resolving clears the alert so the next question alerts again", async () => {
	const h = harness();
	h.alert.onEvent(asked(1, "a"), h.ctx);
	h.alert.clear(); // the dock's answer path
	h.alert.onEvent(asked(2, "b"), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(2);
	expect(h.notifyCalls()).toHaveLength(2);

	const other = harness();
	other.alert.onEvent(asked(1, "a"), other.ctx);
	other.alert.onEvent(resolved("a"), other.ctx);
	other.alert.onEvent(asked(2, "b"), other.ctx);
	await Bun.sleep(0);
	expect(other.played.ask).toBe(2);
	expect(other.notifyCalls()).toHaveLength(2);
});

test("a replacement question at a different seq without resolve is not a new arrival", () => {
	const h = harness();
	h.alert.onEvent(asked(1, "a"), h.ctx);
	h.alert.onEvent(asked(2, "b"), h.ctx);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toHaveLength(1);
});

test("a repeated question at the same seq does not re-alert", () => {
	const h = harness();
	h.alert.onEvent(asked(7, "a"), h.ctx);
	h.alert.onEvent(resolved("a"), h.ctx);
	h.alert.onEvent(asked(7, "b"), h.ctx);
	expect(h.played.ask).toBe(1);
});

test("mount forwards question events through the state fold", async () => {
	const h = harness({ visibility: "visible" });
	const applied = [];
	h.ctx.state.applyEvents = (events) => applied.push(...events);
	h.ctx.state.apply = () => {};
	mount(h.ctx, {
		crust: { invoke: async (...args) => h.calls.push(args) },
		sound: { playAsk() { h.played.ask += 1; } },
		visibility: () => "visible",
		warn: (line) => h.warns.push(line),
	});
	h.ctx.state.applyEvents([{ type: "status", turn: "idle", seq: 1 }, asked(2)]);
	await Bun.sleep(0);
	expect(applied).toHaveLength(2);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toEqual([]);
});
