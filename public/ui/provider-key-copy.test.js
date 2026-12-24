// Copy and sample-data contracts found in the committed settings frames.

import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";

function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const child of node.children ?? []) {
		const hit = byAria(child, label);
		if (hit) return hit;
	}
	return null;
}

function walk(node, visit) {
	visit(node);
	for (const child of node.children ?? []) walk(child, visit);
}

function harness() {
	const savedDocument = globalThis.document;
	const root = make("div");
	const documentElement = make("html");
	documentElement.style.setProperty = () => {};
	globalThis.document = {
		documentElement,
		activeElement: null,
		createElement: (tag) => make(tag),
	};
	const state = {
		settings: {
			baseUrl: "https://saved.test/v1",
			model: "",
			theme: "dark",
			keyStored: false,
		},
	};
	mount(root, { state, subscribe() {}, command() { return Promise.resolve(); }, invoke() { return Promise.resolve([]); } });
	return {
		root,
		restore() { globalThis.document = savedDocument; },
	};
}

test("the API key card gives one instruction: condition in helper, action in placeholder", () => {
	const h = harness();
	try {
		const key = byAria(h.root, "API key (write only)");
		const helpers = [];
		walk(h.root, (node) => {
			if (node.getAttribute?.("role") === "status") helpers.push(node);
		});
		const helper = helpers.find((node) => String(node.textContent).includes("API key"));
		expect(helper).toBeDefined();
		expect(helper.textContent).toBe("No API key stored.");
		expect(key.placeholder).toBe("Paste a new API key and save.");
		// Neither line repeats the other's verb or instruction.
		expect(key.placeholder).not.toMatch(/stored|add one/i);
		expect(helper.textContent).not.toMatch(/paste|save|add one/i);
	} finally {
		h.restore();
	}
});

function sources(dir, out = []) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name !== "fixtures") sources(path, out);
			continue;
		}
		if (/\.(js|ts)$/.test(entry.name) && !entry.name.includes(".test.")) out.push(path);
	}
	return out;
}

test("app code emits no api.example.com endpoint", () => {
	const dirs = [
		fileURLToPath(new URL("./", import.meta.url)),
		fileURLToPath(new URL("../../src/", import.meta.url)),
	];
	const hits = [];
	for (const dir of dirs) {
		for (const file of sources(dir)) {
			if (readFileSync(file, "utf8").includes("api.example.com")) hits.push(file);
		}
	}
	expect(hits).toEqual([]);
});
