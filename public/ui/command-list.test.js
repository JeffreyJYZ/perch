import { expect, test } from "bun:test";
import { mountCommandList, NAMES } from "./command-list.js";
import { make, all } from "./test-dom.js";

function harness() {
	const root = make("div");
	const ta = make("textarea");
	const run = [];
	const opts = {
		waiting: () => false,
		update() {},
		lastNote: "",
		setNote(text) {
			this.lastNote = text;
		},
		run: (text) => run.push(text),
	};
	const list = mountCommandList(root, ta, {}, opts);
	ta.addEventListener("keydown", (ev) => list.onKey(ev));
	return { root, ta, list, run, opts };
}

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		await fn();
	} finally {
		globalThis.document = prev;
	}
}

test("a bare slash opens the list; filtering is literal", async () => {
	await withDoc(() => {
		const h = harness();
		expect(NAMES).toEqual([
			"compact", "undo", "redo", "diff", "rename", "delete", "import", "ask",
		]);
		expect(h.list.isOpen()).toBe(false);
		h.ta.value = "/";
		h.list.onInput();
		expect(h.list.isOpen()).toBe(true);
		expect(all(h.root, "cmd-row").length).toBe(8);
		expect(all(h.root, "cmd-row").map((r) => r.textContent)).toContain("/redo");
		h.ta.value = "/di";
		h.list.onInput();
		expect(all(h.root, "cmd-row").map((r) => r.textContent)).toEqual(["/diff"]);
	});
});

test("Enter takes the row into the composer, a second Enter runs it", async () => {
	await withDoc(() => {
		const h = harness();
		h.ta.value = "/";
		h.list.onInput();
		h.ta.fire("keydown", { key: "Enter" });
		expect(h.ta.value).toBe("/compact");
		expect(h.list.isOpen()).toBe(false);
		h.ta.fire("keydown", { key: "Enter" });
		expect(h.run).toEqual(["/compact"]);
		expect(h.ta.value).toBe("");
	});
});

test("Escape closes the list and returns the composer to ordinary typing", async () => {
	await withDoc(() => {
		const h = harness();
		h.ta.value = "/di";
		h.list.onInput();
		expect(h.list.isOpen()).toBe(true);
		h.ta.fire("keydown", { key: "Escape" });
		expect(h.list.isOpen()).toBe(false);
		expect(h.ta.value).toBe("di");
		expect(h.run.length).toBe(0);
	});
});

test("arrow keys move the selection and an argument closes the list", async () => {
	await withDoc(() => {
		const h = harness();
		h.ta.value = "/";
		h.list.onInput();
		h.ta.fire("keydown", { key: "ArrowDown" });
		h.ta.fire("keydown", { key: "Enter" });
		expect(h.ta.value).toBe("/undo");
		h.ta.value = "/diff src/a.ts";
		h.list.onInput();
		expect(h.list.isOpen()).toBe(false);
	});
});

test("the list stays closed while approval is waiting", async () => {
	await withDoc(() => {
		const h = harness();
		h.opts.waiting = () => true;
		h.ta.value = "/";
		h.list.onInput();
		expect(h.list.isOpen()).toBe(false);
	});
});

test("import is listed and picking it leaves a space for the path", async () => {
	await withDoc(() => {
		const h = harness();
		h.ta.value = "/imp";
		h.list.onInput();
		expect(all(h.root, "cmd-row").map((r) => r.textContent)).toEqual(["/import"]);
		h.ta.fire("keydown", { key: "Enter" });
		expect(h.ta.value).toBe("/import ");
	});
});

test("ask is listed and picking it leaves a space for the question", async () => {
	await withDoc(() => {
		const h = harness();
		h.ta.value = "/as";
		h.list.onInput();
		expect(all(h.root, "cmd-row").map((r) => r.textContent)).toEqual(["/ask"]);
		h.ta.fire("keydown", { key: "Enter" });
		expect(h.ta.value).toBe("/ask ");
	});
});
