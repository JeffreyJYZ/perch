import { expect, test } from "bun:test";
import { mount } from "./state.js";
import { ANSWER, JOURNAL, REASONING } from "./stream-fixture.js";

function store() {
	const ctx = {
		listeners: new Set(),
		subscribe(fn) {
			this.listeners.add(fn);
			return () => this.listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(this.listeners)) fn(keys);
		},
	};
	return { ctx, state: mount({}, ctx) };
}

test("state exposes direct fields and get() without a key", () => {
	const { ctx, state } = store();
	expect(state.sessions).toEqual([]);
	expect(ctx.state.get()).toBe(state);
	expect(state.get("turn")).toBe("idle");
});

test("a delta after a persisted item opens its own draft, never mutating the record", () => {
	const { state } = store();
	state.applyEvents([
		{ seq: 1, type: "item", item: { kind: "assistant", text: "one" } },
		{ seq: 2, type: "item", item: { kind: "tool", name: "read", status: "ok", output: "x" } },
		{ seq: 3, type: "delta", id: "round-2", text: "two" },
		{ seq: 4, type: "delta", id: "round-2", text: "!" },
	]);
	expect(state.items.length).toBe(3);
	expect(state.items[0].text).toBe("one");
	expect(state.items[2].kind).toBe("assistant");
	expect(state.items[2].text).toBe("two!");
	expect(state.drafts).toEqual([state.items[2]]);
	expect(state.streamLine).toBe("!");
	expect(state.cursor).toBe(4);
});

test("a delta after a tool opens a fresh assistant item", () => {
	const { state } = store();
	state.applyEvents([
		{ seq: 1, type: "item", item: { kind: "assistant", text: "one" } },
		{ seq: 2, type: "item", item: { kind: "tool", name: "read", status: "ok", output: "x" } },
		{ seq: 3, type: "delta", id: "b", text: "two" },
		{ seq: 4, type: "delta", id: "b", text: "!" },
	]);
	expect(state.items.length).toBe(3);
	expect(state.items[2].text).toBe("two!");
	expect(state.items[0].text).toBe("one");
});

test("status idle closes the stream and permission-resolved clears the card", () => {
	const { state } = store();
	state.apply({ seq: 1, type: "status", turn: "running" });
	state.apply({ seq: 2, type: "permission", request: { id: "p", tool: "write" } });
	expect(state.approval?.id).toBe("p");
	state.apply({ seq: 3, type: "permission-resolved", id: "p", decision: "once" });
	expect(state.approval).toBe(null);
	state.apply({ seq: 4, type: "status", turn: "idle" });
	expect(state.turn).toBe("idle");
	expect(state.streamLine).toBe("");
	expect(state.owners.size).toBe(0);
});

test("set and patch notify with the changed keys", () => {
	const { ctx, state } = store();
	const seen = [];
	ctx.subscribe((keys) => seen.push(...keys));
	state.set("turn", "running");
	state.patch({ turn: "running", models: [] });
	expect(seen).toEqual(["turn", "models"]);
});

test("reset rebuilds a session from replayed items and a stored cursor", () => {
	const { state } = store();
	state.apply({ seq: 9, type: "item", item: { kind: "note", text: "old" } });
	state.reset([{ kind: "user", text: "fresh" }], 4);
	expect(state.items.length).toBe(1);
	expect(state.cursor).toBe(4);
	expect(state.turn).toBe("idle");
});

test("an emit with no key list does not throw and clears a stale error attribute", () => {
	const attributes = new Map();
	const root = {
		setAttribute: (name, value) => attributes.set(name, value),
		removeAttribute: (name) => attributes.delete(name),
	};
	const ctx = {
		listeners: new Set(),
		subscribe(fn) {
			this.listeners.add(fn);
			return () => this.listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(this.listeners)) fn(keys);
		},
	};
	mount(root, ctx);
	expect(() => ctx.emit()).not.toThrow();
	ctx.emit(["error"]);
	expect(attributes.has("data-error")).toBe(false);
});

test("a reasoning delta opens a reasoning draft, never the assistant text", () => {
	const { state } = store();
	state.apply({ seq: 1, type: "delta", id: "round-1-r", text: "think" });
	expect(state.items.length).toBe(1);
	expect(state.items[0].kind).toBe("reasoning");
	expect(state.items[0].text).toBe("think");
	state.apply({ seq: 2, type: "delta", id: "round-1", text: "answer" });
	expect(state.items.map((item) => item.kind)).toEqual(["reasoning", "assistant"]);
	expect(state.items[1].text).toBe("answer");
});

test("a persisted item rewrites its draft in place instead of adding a card", () => {
	const { state } = store();
	state.apply({ seq: 1, type: "item", item: { kind: "user", text: "hi" } });
	state.apply({ seq: 2, type: "delta", id: "round-1-r", text: "partial" });
	state.apply({ seq: 3, type: "delta", id: "round-1", text: "Answer" });
	const reasoning = state.items[1];
	const assistant = state.items[2];
	state.apply({ seq: 4, type: "item", item: { kind: "reasoning", text: "Full thought" } });
	state.apply({ seq: 5, type: "item", item: { kind: "assistant", text: "Answer, persisted." } });
	expect(state.items.length).toBe(3);
	expect(state.items[1]).toBe(reasoning);
	expect(state.items[2]).toBe(assistant);
	expect(state.items[1].text).toBe("Full thought");
	expect(state.items[2].text).toBe("Answer, persisted.");
	expect(state.drafts).toEqual([]);
});

test("a new user item retires a draft that never persisted", () => {
	const { state } = store();
	state.apply({ seq: 1, type: "delta", id: "round-1", text: "half a" });
	state.apply({ seq: 2, type: "item", item: { kind: "user", text: "next" } });
	state.apply({ seq: 3, type: "delta", id: "round-1", text: "answer too" });
	state.apply({ seq: 4, type: "item", item: { kind: "assistant", text: "answer too" } });
	expect(state.items.map((item) => item.kind)).toEqual(["assistant", "user", "assistant"]);
	expect(state.items[0].text).toBe("half a");
	expect(state.items[2].text).toBe("answer too");
});

test("the measured journal folds to one reasoning item and one assistant item", () => {
	const { state } = store();
	for (const event of JOURNAL) state.apply(event);
	expect(state.items.map((item) => item.kind)).toEqual(["user", "reasoning", "assistant"]);
	expect(state.items[1].text).toBe(REASONING);
	expect(state.items[2].text).toBe(ANSWER);
	expect(state.drafts).toEqual([]);
	const joined = state.items.map((item) => item.text ?? "").join("\n");
	expect(joined).not.toContain(REASONING + ANSWER);
});
