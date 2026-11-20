// The strip is pure DOM: no bridge, no app launch. It draws state and redraws from remove answers.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount } from "./queue-strip.js";

function setup(items) {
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
		invoke: async (name, args) => {
			calls.push([name, args]);
			return { ok: true, items: [{ text: "left" }] };
		},
	};
	return {
		root,
		calls,
		strip: mount(root, ctx),
		fire(keys) {
			for (const fn of listeners) fn(keys);
		},
		setQueue(value) {
			queue = value;
		},
		queue: () => queue,
	};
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

test("an empty queue hides the strip; a change draws one row per prompt with ghost × buttons", () => {
	withDocument(() => {
		const h = setup([]);
		expect(h.root.hidden).toBe(true);
		const filled = setup([{ text: "first" }, { text: "second" }]);
		expect(filled.root.hidden).toBe(false);
		expect(all(filled.root, "queue-row")).toHaveLength(2);
		const rows = all(filled.root, "queue-row");
		expect(textOf(find(rows[0], "queue-text"))).toBe("first");
		const buttons = all(filled.root, "queue-remove");
		expect(buttons[0].getAttribute("aria-label")).toBe("Remove queued prompt 1");
		expect(buttons[1].getAttribute("aria-label")).toBe("Remove queued prompt 2");
		expect(buttons[0].textContent).toBe("×");
		expect(filled.root.getAttribute("aria-live")).toBe("polite");
	});
});

test("× invokes queue remove at that index and redraws from the command's items", async () => {
	await withDocument(async () => {
		const h = setup([{ text: "first" }, { text: "second" }]);
		all(h.root, "queue-remove")[0].click();
		await Bun.sleep(0);
		expect(h.calls).toEqual([["queue", { id: "s1", op: "remove", at: 0 }]]);
		expect(h.queue()).toEqual([{ text: "left" }]);
		expect(all(h.root, "queue-row")).toHaveLength(1);
		expect(textOf(find(h.root, "queue-text"))).toBe("left");
	});
});

test("a queue state event redraws the strip without waiting for a poll", () => {
	withDocument(() => {
		const h = setup([]);
		h.setQueue([{ text: "new" }]);
		h.fire(["queue"]);
		expect(h.root.hidden).toBe(false);
		expect(all(h.root, "queue-row")).toHaveLength(1);
		expect(textOf(find(h.root, "queue-text"))).toBe("new");
	});
});
