// The strip is pure DOM: no bridge, no app launch. It draws state and redraws from command answers.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount } from "./queue-strip.js";

function setup(items, handler) {
	const root = make("div");
	const listeners = [];
	const calls = [];
	const options = [];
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
		invoke: async (name, args, opts) => {
			calls.push([name, args]);
			options.push(opts);
			if (handler) return handler(name, args, opts);
			return { ok: true, items: [{ text: "left" }] };
		},
	};
	return {
		root,
		calls,
		options,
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
		expect(h.options[0].quiet).toBe(true);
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

test("↑/↓ send op move with from and to; boundary buttons stay focusable but inert", async () => {
	await withDocument(async () => {
		const h = setup([{ text: "a" }, { text: "b" }, { text: "c" }]);
		const up = all(h.root, "queue-up");
		const down = all(h.root, "queue-down");
		expect(up[0].getAttribute("aria-disabled")).toBe("true");
		expect(down[2].getAttribute("aria-disabled")).toBe("true");
		expect(up[2].getAttribute("aria-disabled")).toBeUndefined();
		up[0].click();
		down[2].click();
		await Bun.sleep(0);
		expect(h.calls).toEqual([]);
		up[2].click();
		down[0].click();
		await Bun.sleep(0);
		expect(h.calls).toEqual([
			["queue", { id: "s1", op: "move", from: 2, to: 1 }],
			["queue", { id: "s1", op: "move", from: 0, to: 1 }],
		]);
		expect(h.queue()).toEqual([{ text: "left" }]);
	});
});

test("Steer sends op steer with the row index and redraws from the answer", async () => {
	await withDocument(async () => {
		const redrawn = [{ text: "steered" }, { text: "rest" }];
		const h = setup([{ text: "a" }, { text: "b" }], () => ({ ok: true, items: redrawn }));
		const steer = all(h.root, "queue-steer");
		expect(steer[0].getAttribute("aria-label")).toBe("Steer queued prompt 1");
		expect(steer[1].getAttribute("aria-label")).toBe("Steer queued prompt 2");
		steer[1].click();
		await Bun.sleep(0);
		expect(h.calls).toEqual([["queue", { id: "s1", op: "steer", at: 1 }]]);
		expect(h.queue()).toEqual(redrawn);
		expect(all(h.root, "queue-row")).toHaveLength(2);
		expect(textOf(find(h.root, "queue-text"))).toBe("steered");
	});
});

test("a refusal draws exactly one line in the strip and a later success clears it", async () => {
	await withDocument(async () => {
		let fail = true;
		const h = setup([{ text: "a" }, { text: "b" }], (_name, _args, opts) => {
			if (fail) {
				opts.onFailure("queue refused: queue.move needs two in-range indexes");
				return undefined;
			}
			return { ok: true, items: [{ text: "after" }] };
		});
		const up = all(h.root, "queue-up");
		up[1].click();
		await Bun.sleep(0);
		up[0].click();
		await Bun.sleep(0);
		const lines = all(h.root, "jobs-error").filter((line) => !line.hidden);
		expect(lines).toHaveLength(1);
		expect(textOf(lines[0])).toBe("queue refused: queue.move needs two in-range indexes");
		expect(lines[0].getAttribute("role")).toBe("status");
		expect(h.root.hidden).toBe(false);
		fail = false;
		all(h.root, "queue-remove")[0].click();
		await Bun.sleep(0);
		expect(all(h.root, "jobs-error").filter((line) => !line.hidden)).toHaveLength(0);
		expect(h.queue()).toEqual([{ text: "after" }]);
	});
});
