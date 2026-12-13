/** The Commands section reuses palette actions; protocol names without one are reference rows. */
import { expect, test } from "bun:test";
import { make, find, textOf } from "./test-dom.js";
import { mount as mountPalette } from "./palette.js";

async function harness({ backend = {} } = {}) {
	const savedDocument = globalThis.document;
	let doc;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			doc.activeElement = n;
		};
		return n;
	};
	const prompt = node("textarea");
	doc = {
		documentElement: node("html"),
		activeElement: null,
		createElement: node,
		getElementById: (id) => (id === "prompt" ? prompt : null),
	};
	globalThis.document = doc;
	const values = { activeId: "", turn: "idle", sessions: [] };
	const calls = [];
	const issued = [];
	const ctx = {
		searchDelay: 0,
		state: {
			get: (key) => values[key],
			set: (key, value) => {
				values[key] = value;
			},
		},
		invoke: async (name, args = {}) => {
			calls.push([name, args]);
			const value = backend[name];
			return typeof value === "function" ? value(args) : value;
		},
		command: (name, payload) => {
			issued.push([name, payload]);
		},
	};
	const host = node("div");
	const palette = mountPalette(host, ctx);
	palette.open();
	return {
		palette,
		host,
		calls,
		issued,
		type(query) {
			palette.input.value = query;
			palette.input.fire("input");
			return palette;
		},
		row(label) {
			return palette.rows().find((row) => row.getAttribute("aria-label") === label);
		},
		restore() {
			globalThis.document = savedDocument;
		},
	};
}

const commands = (h) => h.calls.filter(([name]) => name === "commands.search");

test("a two-character query searches once; a hit with an action calls it once", async () => {
	const h = await harness({
		backend: { "commands.search": () => ({ ok: true, commands: [{ name: "session.new" }] }) },
	});
	try {
		h.type("se");
		await Bun.sleep(5);
		expect(commands(h)).toEqual([["commands.search", { query: "se" }]]);
		const row = h.row("session.new");
		expect(row).toBeDefined();
		row.fire("click");
		await Bun.sleep(0);
		expect(h.issued).toEqual([["session.new", {}]]);
	} finally {
		h.restore();
	}
});

test("a one-character query sends no commands.search", async () => {
	const h = await harness({
		backend: { "commands.search": () => ({ ok: true, commands: [{ name: "session.new" }] }) },
	});
	try {
		h.type("s");
		await Bun.sleep(5);
		expect(commands(h)).toEqual([]);
	} finally {
		h.restore();
	}
});

test("a no-match query draws the shared empty copy with the query", async () => {
	const h = await harness({ backend: { "commands.search": () => ({ ok: true, commands: [] }) } });
	try {
		h.type("zz");
		await Bun.sleep(5);
		expect(h.palette.rows()).toHaveLength(0);
		expect(textOf(find(h.host, "pick-none-copy"))).toBe('No commands match "zz".');
	} finally {
		h.restore();
	}
});

test("a readable cycle row issues mode.cycle; the Commands hit reuses it", async () => {
	const h = await harness({
		backend: { "commands.search": () => ({ ok: true, commands: [{ name: "mode.cycle" }] }) },
	});
	try {
		const row = h.row("Cycle agent (Build / Plan)");
		expect(row).toBeDefined();
		row.fire("click");
		await Bun.sleep(0);
		expect(h.issued).toEqual([["mode.cycle", {}]]);
		h.palette.open(); // a row closes the dialog; reopen for the Commands search
		h.type("cy");
		await Bun.sleep(5);
		const hit = h.row("mode.cycle");
		expect(hit).toBeDefined();
		expect(hit.getAttribute("aria-disabled")).not.toBe("true");
		hit.fire("click");
		await Bun.sleep(0);
		expect(h.issued).toEqual([["mode.cycle", {}], ["mode.cycle", {}]]);
	} finally {
		h.restore();
	}
});

test("a protocol name with no palette action is not clickable", async () => {
	const h = await harness({
		backend: { "commands.search": () => ({ ok: true, commands: [{ name: "session.open" }] }) },
	});
	try {
		h.type("op");
		await Bun.sleep(5);
		const reference = h.row("session.open");
		expect(reference).toBeDefined();
		expect(reference.getAttribute("aria-disabled")).toBe("true");
		reference.fire("click");
		await Bun.sleep(0);
		expect(h.issued).toEqual([]);
		expect(h.palette.isOpen()).toBe(true);
	} finally {
		h.restore();
	}
});
