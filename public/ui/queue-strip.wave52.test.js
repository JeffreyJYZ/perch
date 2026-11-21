// Wave 52 queue lane: one pending undo, driven entirely through the strip's own DOM.
import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { mount } from "./queue-strip.js";

function setup(items, handler) {
	const root = make("div");
	const listeners = [];
	const calls = [];
	let queue = items;
	const ctx = {
		state: {
			get: (key) => ({ queue, activeId: "s1" })[key],
			set(key, value) {
				if (key === "queue") queue = value;
				for (const fn of listeners) fn([key]);
			},
		},
		subscribe(fn) {
			listeners.push(fn);
		},
		invoke: async (_name, args, opts) => {
			calls.push(["queue", args]);
			if (handler) return handler(args, opts);
			return { ok: true, items: [] };
		},
	};
	return { root, calls, strip: mount(root, ctx), fire: (keys) => keys.forEach((k) => listeners.forEach((f) => f([k]))) };
}

async function withDocument(fn) {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		return await fn();
	} finally {
		globalThis.document = saved;
	}
}

test("the last removal draws an Undo row named by the removed text; Undo restores and redraws", async () => {
	await withDocument(async () => {
		const items = [{ text: "a" }, { text: "b" }, { text: "c" }];
		const h = setup(items, (args) => ({
			ok: true,
			items: args.op === "remove" ? [{ text: "a" }, { text: "c" }] : items,
		}));
		expect(all(h.root, "queue-undo")).toHaveLength(0);
		all(h.root, "queue-remove")[1].click();
		await Bun.sleep(0);
		const undo = all(h.root, "queue-undo")[0];
		expect(undo).toBeTruthy();
		expect(undo.getAttribute("aria-label"), "removed text is the accessible name").toBe("b");
		expect(textOf(undo)).toBe("Undo");
		expect(all(h.root, "queue-row")).toHaveLength(2);
		undo.click();
		await Bun.sleep(0);
		expect(h.calls).toEqual([
			["queue", { id: "s1", op: "remove", at: 1 }],
			["queue", { id: "s1", op: "restore", at: 1, text: "b" }],
		]);
		// The answer, not a client copy, redraws the row.
		expect(all(h.root, "queue-undo")).toHaveLength(0);
		expect(all(h.root, "queue-text").map(textOf)).toEqual(["a", "b", "c"]);
	});
});

test("a second removal replaces the pending undo; nothing restores on its own", async () => {
	await withDocument(async () => {
		const items = [{ text: "a" }, { text: "b" }];
		const h = setup(items, () => ({ ok: true, items }));
		all(h.root, "queue-remove")[0].click();
		await Bun.sleep(0);
		expect(all(h.root, "queue-undo")[0].getAttribute("aria-label")).toBe("a");
		all(h.root, "queue-remove")[1].click();
		await Bun.sleep(0);
		const undos = all(h.root, "queue-undo");
		expect(undos).toHaveLength(1);
		expect(undos[0].getAttribute("aria-label")).toBe("b");
		expect(h.calls.filter(([, args]) => args.op === "restore")).toHaveLength(0);
	});
});

test("a turn boundary clears the pending undo and can hide an empty strip", async () => {
	await withDocument(async () => {
		const h = setup([{ text: "a" }], () => ({ ok: true, items: [] }));
		all(h.root, "queue-remove")[0].click();
		await Bun.sleep(0);
		expect(all(h.root, "queue-undo")).toHaveLength(1);
		h.fire(["turn"]);
		expect(all(h.root, "queue-undo")).toHaveLength(0);
		expect(h.root.hidden).toBe(true);
	});
});

test("a refused restore draws one line and keeps the undo so it can be retried", async () => {
	await withDocument(async () => {
		let fail = true;
		const h = setup([{ text: "a" }], (args, opts) => {
			if (args.op === "remove") return { ok: true, items: [] };
			if (fail) {
				opts.onFailure("queue refused: queue.restore needs the prompt text");
				return undefined;
			}
			return { ok: true, items: [{ text: "a" }] };
		});
		all(h.root, "queue-remove")[0].click();
		await Bun.sleep(0);
		all(h.root, "queue-undo")[0].click();
		await Bun.sleep(0);
		const lines = all(h.root, "jobs-error").filter((line) => !line.hidden);
		expect(lines).toHaveLength(1);
		expect(textOf(lines[0])).toBe("queue refused: queue.restore needs the prompt text");
		expect(all(h.root, "queue-undo")).toHaveLength(1);
		fail = false;
		all(h.root, "queue-undo")[0].click();
		await Bun.sleep(0);
		expect(all(h.root, "queue-undo")).toHaveLength(0);
		expect(all(h.root, "queue-text").map(textOf)).toEqual(["a"]);
	});
});
