// Every MCP row is three items: a name, a quiet transport label, and one action
// group. The group is a single flex item, so a narrow row wraps all three actions
// together instead of dropping Remove onto a line of its own.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, has, make } from "./test-dom.js";
import { mount } from "./mcp-pane.js";

const SERVERS = [
	{ name: "filesystem", transport: "stdio", command: "npx filesystem" },
	{ name: "fetch", transport: "http", url: "https://example.test/mcp" },
];

function sheet(name) {
	return readFileSync(new URL(name, import.meta.url), "utf8");
}

function block(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at, `missing rule ${selector}`).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function harness() {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag), getElementById: () => null };
	const listeners = new Set();
	const ctx = {
		state: { settings: { mcpServers: SERVERS } },
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		command: () => Promise.resolve({ ok: true }),
	};
	const root = make("div");
	mount(root, ctx);
	for (const fn of Array.from(listeners)) fn([]);
	return {
		root,
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

test("each row holds the name, transport and one group of three actions", () => {
	const h = harness();
	try {
		const rows = all(h.root, "mcp-row");
		expect(rows).toHaveLength(2);
		for (const [at, row] of rows.entries()) {
			expect(row.children).toHaveLength(3);
			const [name, kind, actions] = row.children;
			expect(has(name, "mcp-name")).toBe(true);
			expect(name.textContent).toBe(SERVERS[at].name);
			expect(has(kind, "mcp-kind")).toBe(true);
			expect(kind.textContent).toBe(at === 0 ? "Local" : "Remote");
			expect(has(actions, "mcp-actions")).toBe(true);
			expect(actions.children.map((b) => b.textContent)).toEqual(["Disable", "Retry", "Remove"]);
		}
		expect(find(h.root, "mcp-actions")?.children).toHaveLength(3);
	} finally {
		h.restore();
	}
});

test("the row wraps only the whole group, never one action on its own", () => {
	const rows = sheet("./settings-rows.css");
	const dialog = sheet("./mcp-dialog.css");
	const row = block(rows, ".mcp-row");
	expect(row).toContain("display: flex");
	expect(row).toContain("flex-wrap: wrap");
	expect(row).not.toContain("grid-template-columns");
	const actions = block(rows, ".mcp-actions");
	expect(actions).toContain("display: flex");
	expect(actions).toContain("flex-wrap: nowrap");
	expect(actions).toContain("margin-inline-start: auto");
	expect(actions).toContain("min-width: 0");
	expect(block(rows, ".mcp-name")).toContain("min-width: 0");
	expect(block(rows, ".mcp-add > button")).toContain("min-height: 30px");
	expect(rows).not.toContain(".mcp-row > button");

	expect(block(dialog, ".mcp-dialog-body .mcp-row")).toContain("flex-wrap: wrap");
	expect(block(dialog, ".mcp-dialog-body .mcp-actions")).toContain("flex-wrap: nowrap");
	expect(block(dialog, ".mcp-dialog-body .mcp-actions")).toContain("margin-inline-start: auto");
	expect(dialog).not.toContain(".mcp-row button");
});
