// The MCP add form is one grid: every control owns a stacked micro-mono label,
// the target spans the form and the action closes it. An empty list carries real
// copy instead of a hidden line inside a zero-height box, and the live note only
// takes a line when it has something to say.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, has, make } from "./test-dom.js";
import { mount } from "./mcp-pane.js";

const css = readFileSync(new URL("./settings-rows.css", import.meta.url), "utf8");

function block(selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at, `missing rule ${selector}`).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function harness(servers = []) {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag), getElementById: () => null };
	const ctx = {
		state: { settings: { mcpServers: servers } },
		subscribe: () => () => {},
		command: () => Promise.resolve({ ok: true }),
	};
	const root = make("div");
	mount(root, ctx);
	return {
		root,
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

test("an empty list carries its own copy and the live note is a quiet line", () => {
	const h = harness();
	try {
		const list = find(h.root, "mcp-list");
		expect(list.children).toHaveLength(1);
		expect(list.children[0].className).toBe("mcp-empty");
		expect(list.children[0].textContent).toBe("No servers configured yet. Add one with Add server.");
		const note = find(h.root, "mcp-note");
		expect(note).not.toBeNull();
		expect(has(note, "field-hint")).toBe(true);
	} finally {
		h.restore();
	}
});

test("every control sits under its own label in one shared grid", () => {
	const h = harness();
	try {
		const cells = all(h.root, "mcp-field");
		expect(cells).toHaveLength(3);
		const [name, transport, target] = cells;
		expect(name.children[0].textContent).toBe("Name");
		expect(name.children[1].attributes["aria-label"]).toBe("MCP server name");
		expect(transport.children[0].textContent).toBe("Transport");
		expect(transport.children[1].tagName).toBe("select");
		expect(target.children[0].textContent).toBe("Command");
		expect(target.children[1].attributes["aria-label"]).toBe("MCP command");
		expect(has(target, "mcp-field-target")).toBe(true);
		expect(target.children[1].placeholder).toBe("npx server");
	} finally {
		h.restore();
	}
});

test("the target label follows the transport", () => {
	const h = harness();
	try {
		const transport = all(h.root, "mcp-field")[1].children[1];
		transport.value = "http";
		transport.fire("change");
		const target = all(h.root, "mcp-field")[2];
		expect(target.children[0].textContent).toBe("URL");
		expect(target.children[1].placeholder).toBe("https://example.com/mcp");
	} finally {
		h.restore();
	}
});

test("the form grid and label recipe are the ones the pane draws", () => {
	const add = block(".mcp-add");
	expect(add).toContain("grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)");
	expect(add).toContain("gap: 12px");
	expect(block(".mcp-field > .mcp-field-label")).toContain("font-family: var(--p-font-mono)");
	expect(block(".mcp-field > .mcp-field-label")).toContain("font-size: var(--p-type-micro-size)");
	expect(block(".mcp-field-target")).toContain("grid-column: 1 / -1");
	expect(block(".mcp-note:empty")).toContain("display: none");
});
