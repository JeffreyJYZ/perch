// Approval-card alerts at the permission event seam. No app, no AudioContext,
// no network: a fake crust records notices and a fake player records the tone.
import { expect, test } from "bun:test";
import { createApprovalAlert, mount } from "./approval-alert.js";

function harness({ visibility = "hidden", settings = {}, failNotify = false } = {}) {
	const calls = [];
	const warns = [];
	const played = { ask: 0 };
	let state = visibility;
	const sound = {
		playAsk() { played.ask += 1; },
	};
	const crust = {
		async invoke(namespace, command, args) {
			calls.push([namespace, command, args]);
			if (command === "notify" && failNotify) throw new Error("not-implemented");
			return undefined;
		},
	};
	const ctx = { state: { settings } };
	const alert = createApprovalAlert({
		crust,
		sound,
		visibility: () => state,
		warn: (line) => warns.push(line),
	});
	return {
		alert,
		ctx,
		calls,
		warns,
		played,
		setVisibility: (value) => (state = value),
		notifyCalls: () => calls.filter(([ns, cmd]) => ns === "notification" && cmd === "notify"),
	};
}

// The request carries fields that must never reach a notice body.
const card = (seq, id = `p${seq}`) => ({
	type: "permission",
	seq,
	request: { id, tool: "bash", target: "/private/key", preview: "secret preview text" },
});
const answered = (id) => ({ type: "permission-resolved", seq: 99, id });

test("a null→card edge in a visible window plays the low tone once and posts nothing", () => {
	const h = harness({ visibility: "visible" });
	h.alert.onEvent(card(1), h.ctx);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toEqual([]);
});

test("a hidden card posts one notice named Needs approval with only the tool name", async () => {
	const h = harness({ visibility: "hidden" });
	h.alert.onEvent(card(4), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toEqual([
		["notification", "notify", { title: "perch — Needs approval", body: "Tool: bash" }],
	]);
	const body = h.notifyCalls()[0][2].body;
	expect(body).not.toContain("/private/key");
	expect(body).not.toContain("secret preview text");
});

test("answering then a new card at a new seq alerts again", async () => {
	const h = harness();
	h.alert.onEvent(card(1, "a"), h.ctx);
	h.alert.onEvent(answered("a"), h.ctx);
	h.alert.onEvent(card(2, "b"), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(2);
	expect(h.notifyCalls()).toHaveLength(2);
});

// A repeated card at the same seq does not re-alert even after the first was answered —
// answering clears the null→object edge, so only the seq guard can suppress this second card.
test("a second card at the same seq does not re-alert after the first is answered", async () => {
	const h = harness();
	h.alert.onEvent(card(7, "first"), h.ctx);
	h.alert.onEvent(answered("first"), h.ctx);
	h.alert.onEvent(card(7, "second"), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toHaveLength(1);
});

test("soundOnAsk false gates only the tone; the hidden notice still posts", async () => {
	const h = harness({ visibility: "hidden", settings: { soundOnAsk: false } });
	h.alert.onEvent(card(1), h.ctx);
	await Bun.sleep(0);
	expect(h.played.ask).toBe(0);
	expect(h.notifyCalls()).toHaveLength(1);
});

test("a replacement card at a different seq without an answer is not a new arrival", () => {
	const h = harness();
	h.alert.onEvent(card(1, "a"), h.ctx);
	h.alert.onEvent(card(2, "b"), h.ctx);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toHaveLength(1);
});

test("a notify refusal logs one quiet line across two cards", async () => {
	const h = harness({ failNotify: true });
	h.alert.onEvent(card(1, "a"), h.ctx);
	h.alert.onEvent(answered("a"), h.ctx);
	h.alert.onEvent(card(2, "b"), h.ctx);
	await Bun.sleep(0);
	expect(h.notifyCalls()).toHaveLength(2);
	expect(h.warns).toHaveLength(1);
	expect(h.warns[0]).toContain("notification failed");
});

test("mount hooks the permission fold; a non-permission event never alerts", async () => {
	const h = harness();
	const applied = [];
	h.ctx.state.applyEvents = (events) => applied.push(...events);
	mount(h.ctx, {
		crust: { invoke: async (...args) => h.calls.push(args) },
		sound: { playAsk() { h.played.ask += 1; } },
		visibility: () => "hidden",
	});
	h.ctx.state.applyEvents([{ type: "status", turn: "running", seq: 1 }, card(2)]);
	await Bun.sleep(0);
	expect(applied).toHaveLength(2);
	expect(h.played.ask).toBe(1);
	expect(h.notifyCalls()).toHaveLength(1);
});
