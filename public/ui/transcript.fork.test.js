// Fork button: rendered on messages only, cuts at the item's seq, opens the new
// session through the sidebar's path, and draws refusals as the existing note.
import { expect, test } from "bun:test";
import { all, find, make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

const ITEMS = [
	{ kind: "user", text: "first", seq: 1 },
	{ kind: "assistant", text: "second", seq: 2 },
	{ kind: "tool", name: "bash", status: "ok", output: "out", seq: 3 },
	{ kind: "note", text: "a note", seq: 4 },
];

function harness(items = ITEMS) {
	const savedDocument = globalThis.document;
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
		getElementById() { return null; },
		execCommand() { return true; },
		body: make("body"),
	};
	const calls = [];
	const commands = [];
	const ctx = {
		subs: new Set(),
		subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
		emit(keys) { for (const fn of Array.from(this.subs)) fn(keys); },
		invoke: async (name, args) => {
			calls.push([name, args]);
			if (name === "session.fork") return { ok: true, id: "fork-1" };
			if (name === "session.list") return [{ id: "fork-1", title: "chat (fork)" }];
			return undefined;
		},
		command: async (name, args) => { commands.push([name, args]); },
		state: null,
	};
	const state = mountState({}, ctx);
	state.patch({ items, activeId: "s-1" });
	const root = make("div");
	mountTranscript(root, ctx);
	return {
		root, ctx, calls, commands, state,
		userNode: find(root, "tr-user"),
		assistantNode: find(root, "tr-assistant"),
		toolNode: find(root, "tr-tool"),
		noteNode: find(root, "tr-note"),
		restore() { globalThis.document = savedDocument; },
	};
}

const settle = async () => { await new Promise((resolve) => setTimeout(resolve, 0)); };
const labels = (node) => all(node, "tr-action").map((b) => [b.textContent, b.getAttribute("aria-label")]);

test("a Fork button sits beside Copy/Quote on messages, not on tools or notes", () => {
	const h = harness();
	try {
		expect(labels(h.userNode)).toEqual([
			["Copy", "Copy user message"],
			["Quote", "Quote user message into prompt"],
			["Fork", "Fork from here"],
		]);
		expect(labels(h.assistantNode)).toEqual([
			["Copy", "Copy assistant message"],
			["Quote", "Quote assistant message into prompt"],
			["Fork", "Fork from here"],
		]);
		expect(labels(h.toolNode)).toEqual([["Copy", "Copy output from bash"]]);
		expect(labels(h.noteNode)).toEqual([]);
	} finally {
		h.restore();
	}
});

test("clicking Fork sends that message's seq, opens the fork and refreshes the sidebar", async () => {
	const h = harness();
	try {
		all(h.userNode, "tr-action")[2].click();
		await settle();
		expect(h.calls).toContainEqual(["session.fork", { id: "s-1", seq: 1 }]);
		expect(h.calls).toContainEqual(["session.list", {}]);
		expect(h.commands).toContainEqual(["session.open", { id: "fork-1" }]);
		expect(h.state.get("sessions")).toEqual([{ id: "fork-1", title: "chat (fork)" }]);
	} finally {
		h.restore();
	}
});

test("a typed refusal is drawn verbatim as the existing note", async () => {
	const h = harness();
	try {
		h.ctx.invoke = async (name, args) => {
			h.calls.push([name, args]);
			return name === "session.fork" ? { ok: false, reason: "no message at 9" } : undefined;
		};
		all(h.assistantNode, "tr-action")[2].click();
		await settle();
		expect(h.state.get("items").at(-1)).toEqual({ kind: "note", text: "no message at 9" });
		expect(h.commands).toEqual([]);
	} finally {
		h.restore();
	}
});

test("a message with no seq cannot be forked", async () => {
	const h = harness([{ kind: "user", text: "live" }]);
	try {
		all(h.userNode, "tr-action")[2].click();
		await settle();
		expect(h.calls).toEqual([]);
		expect(h.commands).toEqual([]);
	} finally {
		h.restore();
	}
});
