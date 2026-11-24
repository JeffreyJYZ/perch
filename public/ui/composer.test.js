import { expect, test } from "bun:test";
import { mount } from "./composer.js";

function make(tag) {
	return {
		tagName: tag,
		children: [],
		listeners: {},
		className: "",
		textContent: "",
		hidden: false,
		value: "",
		style: {},
		scrollHeight: 0,
		classList: { add() {}, remove() {} },
		append(...kids) {
			this.children.push(...kids);
		},
		replaceChildren(...kids) {
			this.children = kids;
		},
		setAttribute(key, value) {
			this[key] = value;
		},
		addEventListener(type, fn) {
			(this.listeners[type] ||= []).push(fn);
		},
		fire(type, event = {}) {
			for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, ...event });
		},
		click() {
			this.fire("click");
		},
	};
}

function find(node, className) {
	if ((node.className || "").split(/\s+/).includes(className)) return node;
	for (const child of node.children || []) {
		const hit = find(child, className);
		if (hit) return hit;
	}
	return null;
}

function byId(node, id) {
	if (!node) return null;
	if (node.id === id) return node;
	for (const child of node.children || []) {
		const hit = byId(child, id);
		if (hit) return hit;
	}
	return null;
}

function harness(models) {
	const root = make("div");
	const sent = [];
	const ctx = {
		state: {
			turn: "idle",
			approval: null,
			activeId: "s1",
			get: (key) => ({ settings: { model: "acme/vision" }, models })[key],
		},
		subscribe() {},
		command(name, args) {
			sent.push({ name, args });
		},
	};
	mount(root, ctx);
	return { root, sent, form: find(root, "composer"), input: byId(root, "attach-file") };
}

const file = (name, type, size, bytes = "QUJD") => ({ name, type, size, bytes });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

class FakeReader {
	readAsDataURL(input) {
		this.result = `data:${input.type};base64,${input.bytes}`;
		queueMicrotask(() => this.onload?.());
	}
}

test("file input, chips and a vision model: submit carries base64 attachments", async () => {
	const previousDocument = globalThis.document;
	const previousReader = globalThis.FileReader;
	globalThis.document = { createElement: make };
	globalThis.FileReader = FakeReader;
	try {
		const models = [{ id: "acme/vision", vision: true }];
		const { root, sent, form, input } = harness(models);
		expect(find(root, "composer-attach").textContent).toBe("Attach");
		input.files = [file("shot.png", "image/png", 4)];
		input.fire("change");
		await settle();
		const chip = find(root, "attach-chip");
		expect(chip).not.toBeNull();
		expect(find(chip, "attach-chip").children[0].src).toBe("data:image/png;base64,QUJD");
		const ta = find(root, "composer-input");
		ta.value = "look";
		form.fire("submit");
		expect(sent[0].name).toBe("prompt.send");
		expect(sent[0].args.attachments).toEqual([
			{ name: "shot.png", mediaType: "image/png", bytes: "QUJD" },
		]);
		expect(find(root, "attach-chip")).toBeNull();
	} finally {
		globalThis.document = previousDocument;
		globalThis.FileReader = previousReader;
	}
});

test("unsupported file and no-vision model both refuse before any command", async () => {
	const previousDocument = globalThis.document;
	const previousReader = globalThis.FileReader;
	globalThis.document = { createElement: make };
	globalThis.FileReader = FakeReader;
	try {
		const { root, sent, form, input } = harness([]);
		input.files = [file("bad.svg", "image/svg+xml", 4)];
		input.fire("change");
		expect(find(root, "control-note").textContent).toContain("unsupported image type");
		input.files = [file("shot.png", "image/png", 4)];
		input.fire("change");
		await settle();
		find(root, "composer-input").value = "look";
		form.fire("submit");
		expect(sent.length).toBe(0);
		expect(find(root, "control-note").textContent).toContain('"acme/vision" does not state it');
	} finally {
		globalThis.document = previousDocument;
		globalThis.FileReader = previousReader;
	}
});

test("Send during a running turn queues, keeps its label, and draws the chip from the position", async () => {
	const previousDocument = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const root = make("div");
		const sent = [];
		let queue = [];
		const ctx = {
			state: {
				turn: "running",
				approval: null,
				activeId: "s1",
				get: (key) => ({ settings: { model: "acme/vision" }, models: [], queue })[key],
				set(key, value) {
					if (key === "queue") queue = value;
				},
			},
			subscribe() {},
			command(name, args) {
				sent.push({ name, args });
				return Promise.resolve({ ok: true, queued: true, position: 1 });
			},
		};
		mount(root, ctx);
		find(root, "composer-input").value = "queued prompt";
		find(root, "composer-input").fire("input");
		expect(find(root, "composer-send").disabled).toBe(false);
		expect(find(root, "composer-send").textContent).toBe("Send");
		expect(find(root, "composer-hint")).toBeNull(); // no hint node in the bar
		find(root, "composer").fire("submit");
		await settle();
		expect(sent[0].name).toBe("prompt.send");
		expect(sent[0].args).toEqual({ id: "s1", text: "queued prompt", delivery: "queue" });
		expect(queue).toEqual([{ text: "queued prompt" }]);
	} finally {
		globalThis.document = previousDocument;
	}
});

test("the shipped markup has the model, overflow and send seam classes", async () => {
	const page = await Bun.file(new URL("../index.html", import.meta.url)).text();
	for (const marker of [
		'id="prompt" class="composer-input"',
		'id="composer-model" class="composer-model is-empty"',
		'id="composer-menu-open" class="composer-overflow"',
		'id="send" class="composer-send primary"',
		'id="composer-menu" class="composer-menu"',
		'id="composer-reason" class="sr-only composer-reason"',
		'id="composer-tip" class="composer-tip"',
	]) {
		expect(page).toContain(marker);
	}
	expect(page).not.toContain('id="hint"');
});
