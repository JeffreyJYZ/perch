import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make, textNode, textOf } from "./test-dom.js";
import { mount } from "./about-pane.js";

const INFO = {
	name: "perch-crust",
	version: "0.1.0",
	id: "app.crust.perch-crust",
	crustVersion: "0.2.6",
	model: "vendor/model",
	dataDir: "/tmp/perch-data",
	logPath: "/tmp/perch-data/logs/app.jsonl",
};

function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const kid of node.children ?? []) {
		const hit = byAria(kid, label);
		if (hit) return hit;
	}
	return null;
}

function harness({ info = INFO, fail = false, clipboard = true } = {}) {
	const savedNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const savedWindow = globalThis.window;
	const savedDocument = globalThis.document;
	const written = [];
	globalThis.navigator = {
		clipboard: {
			async writeText(text) {
				if (clipboard) written.push(text);
				else throw new Error("clipboard denied");
			},
		},
	};
	const calls = [];
	globalThis.window = {
		crust: {
			invoke: async (name) => {
				calls.push(name);
				if (fail) throw new Error("about service is offline");
				return info;
			},
		},
	};
	globalThis.document = { createElement: make, createTextNode: textNode, activeElement: null };
	const listeners = new Set();
	const state = {
		settingsSection: "",
		items: [],
		get(key) {
			return this[key];
		},
		set(key, value) {
			this[key] = value;
			for (const fn of Array.from(listeners)) fn([key]);
		},
	};
	const ctx = { state, subscribe(fn) { listeners.add(fn); } };
	const root = make("div");
	const pane = mount(ctx);
	root.append(pane.element);
	return {
		root,
		pane,
		state,
		calls,
		written,
		byAria: (label) => byAria(root, label),
		restore() {
			if (savedNav) Object.defineProperty(globalThis, "navigator", savedNav);
			else delete globalThis.navigator;
			globalThis.window = savedWindow;
			globalThis.document = savedDocument;
		},
	};
}

const flush = () => Bun.sleep(0);
const rowText = (h, cls) => textOf(find(h.root, cls));

test("About draws every backend value after the bridge is ready", async () => {
	const h = harness();
	try {
		await flush();
		expect(h.calls).toEqual(["about.get"]);
		expect(textOf(find(h.root, "about"))).toContain("perch-crust");
		expect(textOf(find(h.root, "about"))).toContain("0.2.6");
		expect(textOf(find(h.root, "about"))).toContain("vendor/model");
		expect(textOf(find(h.root, "about"))).toContain("/tmp/perch-data/logs/app.jsonl");
	} finally {
		h.restore();
	}
});

test("opening the about section refreshes once per open", async () => {
	const h = harness();
	try {
		await flush();
		h.state.set("settingsSection", "about");
		await flush();
		expect(h.calls).toEqual(["about.get", "about.get"]);
		h.state.set("settingsSection", "about");
		await flush();
		expect(h.calls).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("the two copy buttons write the values and announce Copied", async () => {
	const h = harness();
	try {
		await flush();
		h.byAria("Copy data directory").fire("click");
		await flush();
		expect(h.written).toEqual(["/tmp/perch-data"]);
		expect(textOf(find(h.root, "copy-tip"))).toBe("Copied");
	} finally {
		h.restore();
	}
});

test("a refused clipboard write announces the failure, not a success", async () => {
	const h = harness({ clipboard: false });
	try {
		await flush();
		h.byAria("Copy log path").fire("click");
		await flush();
		expect(textOf(all(h.root, "copy-tip").at(-1))).toBe("Copy failed");
	} finally {
		h.restore();
	}
});

test("a failed about.get draws the backend sentence on the pane line", async () => {
	const h = harness({ fail: true });
	try {
		await flush();
		expect(textOf(find(h.root, "about-line"))).toBe(
			"about.get refused: about service is offline",
		);
	} finally {
		h.restore();
	}
});

test("the contributors row is present", async () => {
	const h = harness();
	try {
		await flush();
		expect(find(h.root, "about-contributors")).not.toBeNull();
		expect(rowText(h, "about-contributors")).toContain("JeffreyJYZ");
	} finally {
		h.restore();
	}
});

test("third-party row carries the crust version about.get returned, not a literal", async () => {
	const h = harness({ info: { ...INFO, crustVersion: "7.7.7" } });
	try {
		await flush();
		const t = rowText(h, "about-third-party");
		expect(t).toContain("7.7.7");
		expect(t).toContain("(MIT)");
		expect(t).toContain("Bun runtime (MIT)");
		expect(t).not.toContain("0.2.6");
	} finally {
		h.restore();
	}
});

test("no licence note: the repository declares no licence row", async () => {
	const h = harness();
	try {
		await flush();
		expect(find(h.root, "about-licence")).toBeNull();
	} finally {
		h.restore();
	}
});

test("no row label starts lowercase; the crust version label is capitalised", async () => {
	const h = harness();
	try {
		await flush();
		const labels = all(h.root, "about-label").map((node) => textOf(node));
		expect(labels.length).toBeGreaterThan(0);
		expect(labels.filter((text) => /^[a-z]/.test(text))).toEqual([]);
		expect(labels).toContain("Crust version");
	} finally {
		h.restore();
	}
});

test("an empty model reads No model selected, never a bare dash", async () => {
	// The composer's empty-model label uses the same sentence in both places.
	const composer = readFileSync(new URL("./composer-dom.js", import.meta.url), "utf8");
	expect(composer).toContain("No model selected");
	for (const model of [undefined, null, ""]) {
		const h = harness({ info: { ...INFO, model } });
		try {
			await flush();
			const row = all(h.root, "about-row").find((node) => textOf(find(node, "about-label")) === "Model");
			expect(row).toBeTruthy();
			expect(textOf(find(row, "about-value"))).toBe("No model selected");
		} finally {
			h.restore();
		}
	}
});

test("a missing crust version is dropped, never printed as undefined", async () => {
	for (const crustVersion of [undefined, null, ""]) {
		const h = harness({ info: { ...INFO, crustVersion } });
		try {
			await flush();
			const t = rowText(h, "about-third-party");
			expect(t).not.toContain("undefined");
			expect(t).not.toContain("null");
			expect(t).toContain("(MIT)");
		} finally {
			h.restore();
		}
	}
});

test("a long path is one ellipsis line; title and Copy keep the full string", async () => {
	const css = readFileSync(new URL("./about-pane.css", import.meta.url), "utf8");
	const at = css.indexOf(".about-value {");
	const rule = css.slice(at, css.indexOf("}", at) + 1);
	expect(rule).toContain("white-space: nowrap");
	expect(rule).toContain("overflow: hidden");
	expect(rule).toContain("text-overflow: ellipsis");
	const h = harness();
	try {
		await flush();
		const path = all(h.root, "about-value").find((node) => textOf(node).includes("/tmp/perch-data"));
		expect(path).toBeTruthy();
		expect(textOf(path)).toBe(INFO.dataDir);
		expect(path.getAttribute("title")).toBe(INFO.dataDir);
		expect(path.getAttribute("data-copy")).toBe(INFO.dataDir);
		expect(path.children.filter((kid) => kid.tagName === "wbr")).toEqual([]);
	} finally {
		h.restore();
	}
});

test("a short path is not truncated: its full text renders unchanged", async () => {
	const h = harness({ info: { ...INFO, dataDir: "/data" } });
	try {
		await flush();
		const path = all(h.root, "about-value").find((node) => node.getAttribute("title") === "/data");
		expect(path).toBeTruthy();
		expect(textOf(path)).toBe("/data");
		expect(textOf(path)).not.toContain("…");
	} finally {
		h.restore();
	}
});
