// The Retry button is a third row action: it calls mcp.retry with that row's name and
// draws the backend's refusal as one line in the pane's polite live note.

import { expect, test } from "bun:test";
import { find, make } from "./test-dom.js";
import { mount } from "./mcp-pane.js";

const SERVERS = [
	{ name: "alpha", transport: "stdio", command: "npx alpha" },
	{ name: "remote", transport: "http", url: "https://example.test/mcp" },
];

function byLabel(node, label) {
	if (node.attributes?.["aria-label"] === label) return node;
	for (const kid of node.children ?? []) {
		const hit = byLabel(kid, label);
		if (hit) return hit;
	}
	return null;
}

function harness({ refusal } = {}) {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag), getElementById: () => null };
	const listeners = new Set();
	const calls = [];
	const ctx = {
		state: { settings: { mcpServers: SERVERS } },
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit() {
			for (const fn of Array.from(listeners)) fn([]);
		},
		command(name, payload) {
			calls.push([name, payload]);
			if (name === "mcp.retry" && refusal) return Promise.reject(refusal);
			return Promise.resolve({ ok: true, servers: SERVERS.length });
		},
	};
	const root = make("div");
	mount(root, ctx);
	ctx.emit();
	return {
		root,
		calls,
		note: find(root, "field-hint"),
		restore: () => {
			globalThis.document = savedDocument;
		},
	};
}

test("each row keeps Enable/Disable and Remove and adds a named Retry button", () => {
	const h = harness();
	try {
		for (const server of SERVERS) {
			expect(byLabel(h.root, `Retry ${server.name}`)?.textContent).toBe("Retry");
			expect(byLabel(h.root, `Enable or disable ${server.name}`)).not.toBeNull();
			expect(byLabel(h.root, `Remove ${server.name}`)).not.toBeNull();
		}
	} finally {
		h.restore();
	}
});

test("Retry calls mcp.retry with that server's name", async () => {
	const h = harness();
	try {
		byLabel(h.root, "Retry remote").click();
		await Bun.sleep(0);
		expect(h.calls).toEqual([["mcp.retry", { name: "remote" }]]);
		expect(h.note.textContent).toContain("2 MCP servers");
	} finally {
		h.restore();
	}
});

test("a retry refusal is drawn verbatim as one line", async () => {
	const h = harness({ refusal: new Error("mcp.retry needs a configured server") });
	try {
		byLabel(h.root, "Retry alpha").click();
		await Bun.sleep(0);
		expect(h.note.textContent).toBe("mcp.retry needs a configured server");
		expect(h.note.textContent).not.toContain("\n");
	} finally {
		h.restore();
	}
});
