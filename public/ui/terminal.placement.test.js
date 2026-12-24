// The dock belongs in the main column, immediately before the composer. Only a
// document with no main column falls back to a body overlay. No app launch.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./terminal.js";

const CSS = readFileSync(new URL("./terminal.css", import.meta.url), "utf8");
const block = (selector) => CSS.slice(CSS.indexOf(`${selector} {`), CSS.indexOf("}", CSS.indexOf(`${selector} {`)));

function harness(shape = "composer") {
	const savedDocument = globalThis.document;
	const head = make("head");
	const body = make("body");
	const main = make("main");
	main.className = "main";
	let composer = null;
	if (shape === "composer" || shape === "id") {
		composer = make("div");
		composer.className = shape === "composer" ? "composer-root" : "composer-block";
		composer.id = "composer";
		main.append(composer);
	}
	if (shape !== "body") body.append(main);
	globalThis.document = {
		head, body, createElement: make,
		getElementById: (id) => (id === "composer" ? composer : null),
		querySelector: (selector) => {
			if (selector === ".composer-root") return shape === "composer" ? composer : null;
			if (selector === "main.main" || selector === "main") return shape === "body" ? null : main;
			return null;
		},
	};
	const api = mount({ crust: { invoke: async () => ({ ok: true }), listen: () => () => {} } });
	return {
		api, main, body, composer,
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("the dock is inserted before .composer-root in the same parent, never appended to body", () => {
	const h = harness("composer");
	try {
		expect(h.api.host.parent).toBe(h.main);
		expect(h.body.children).not.toContain(h.api.host);
		expect(h.main.children.indexOf(h.api.host)).toBe(h.main.children.indexOf(h.composer) - 1);
		expect(h.api.host.classList.contains("terminal-dock--overlay")).toBe(false);
	} finally {
		h.restore();
	}
});

test("with only #composer, the dock sits before its nearest block container", () => {
	const h = harness("id");
	try {
		expect(h.api.host.parent).toBe(h.main);
		expect(h.main.children.indexOf(h.api.host)).toBe(h.main.children.indexOf(h.composer) - 1);
	} finally {
		h.restore();
	}
});

test("without a composer, the dock falls back to the main column, then to a body overlay", () => {
	const mainOnly = harness("main");
	try {
		expect(mainOnly.api.host.parent).toBe(mainOnly.main);
		expect(mainOnly.api.host.classList.contains("terminal-dock--overlay")).toBe(false);
	} finally {
		mainOnly.restore();
	}
	const bodyOnly = harness("body");
	try {
		expect(bodyOnly.api.host.parent).toBe(bodyOnly.body);
		expect(bodyOnly.api.host.classList.contains("terminal-dock--overlay")).toBe(true);
	} finally {
		bodyOnly.restore();
	}
});

test("the in-flow dock is a non-shrinking flex item; only body placement is fixed", () => {
	expect(block(".terminal-dock")).toContain("flex: 0 0 auto");
	expect(block(".terminal-dock")).not.toContain("position: fixed");
	expect(block(".terminal-dock--overlay")).toContain("position: fixed");
	expect(block(".terminal-dock")).toContain("max-height: 38vh");
});
