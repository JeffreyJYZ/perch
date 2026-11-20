import { expect, test } from "bun:test";
import { make, find, textOf } from "./test-dom.js";
import { mount as mountModelPicker, EMPTY_LINE } from "./model-picker.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { invoke } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

async function harness(models, settings = { model: "z-ai/glm" }) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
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
	const wire = [];
	globalThis.window = {
		crust: {
			invoke: async (name, command, _args) => {
				if (typeof command === "string") throw new Error(`app.${command}`);
				wire.push([name, command ?? {}]);
				if (name === "model.list") {
					if (models instanceof Error) throw models;
					return models;
				}
				return undefined;
			},
		},
	};
	const commands = [];
	const ctx = {
		invoke,
		state: { get: (key) => (key === "settings" ? settings : undefined) },
		command: (name, payload) => {
			commands.push([name, payload]);
			return Promise.resolve();
		},
	};
	const host = node("div");
	const picker = mountModelPicker(host, ctx);
	return {
		doc,
		host,
		picker,
		prompt,
		wire,
		commands,
		open: async () => {
			picker.open();
			await Bun.sleep(0);
		},
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

test("the list comes from the backend's own model.list answer, never a hardcoded one", async () => {
	const h = await harness([{ id: "acme/only", name: "Only" }]);
	try {
		await h.open();
		expect(h.wire).toContainEqual(["model.list", {}]);
		expect(h.picker.rows()).toHaveLength(1);
		expect(textOf(h.picker.rows()[0])).toContain("acme/only");
		expect(textOf(h.host)).not.toContain("z-ai/glm");
	} finally {
		h.restore();
	}
});

test("the current model is marked and Enter saves the chosen id exactly once", async () => {
	const h = await harness([
		{ id: "z-ai/glm", name: "GLM" },
		{ id: "openai/gpt", name: "GPT" },
	]);
	try {
		await h.open();
		expect(h.picker.rows()[0].getAttribute("aria-selected")).toBe("true");
		expect(textOf(h.picker.rows()[0])).toContain("current");
		h.picker.input.fire("keydown", { key: "ArrowDown" });
		expect(h.picker.rows()[1].getAttribute("aria-selected")).toBe("true");
		h.picker.input.fire("keydown", { key: "Enter" });
		expect(h.commands).toEqual([["settings.save", { model: "openai/gpt" }]]);
		expect(h.picker.isOpen()).toBe(false);
		expect(h.doc.activeElement).toBe(h.prompt);
	} finally {
		h.restore();
	}
});

test("a refused call draws the backend sentence verbatim, never 'no models'", async () => {
	const h = await harness(new Error("provider key is not set"));
	try {
		await h.open();
		const line = find(h.host, "pick-error");
		expect(textOf(line)).toBe("model.list refused: provider key is not set");
		expect(h.picker.rows()).toHaveLength(0);
		expect(textOf(h.host)).not.toContain("no models");
	} finally {
		h.restore();
	}
});

test("an empty answer draws exactly the one empty-list line", async () => {
	const h = await harness([]);
	try {
		await h.open();
		expect(textOf(find(h.host, "pick-list"))).toBe(EMPTY_LINE);
		expect(h.picker.rows()).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("Esc closes without saving", async () => {
	const h = await harness([{ id: "acme/only", name: "Only" }]);
	try {
		await h.open();
		expect(h.picker.isOpen()).toBe(true);
		h.picker.input.fire("keydown", { key: "Escape" });
		expect(h.picker.isOpen()).toBe(false);
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a literal filter narrows the provider ids", async () => {
	const h = await harness([
		{ id: "acme/only", name: "Only" },
		{ id: "other/model", name: "Other" },
	]);
	try {
		await h.open();
		h.picker.input.value = "ACME/";
		h.picker.input.fire("input");
		expect(h.picker.rows()).toHaveLength(1);
		expect(textOf(h.picker.rows()[0])).toContain("acme/only");
	} finally {
		h.restore();
	}
});
