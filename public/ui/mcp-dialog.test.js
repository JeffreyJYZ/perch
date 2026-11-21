// The dialog is a second entry to mcp-pane's rows, so these tests drive the
// pane's own buttons and assert on the one settings.save path they all use.

import { expect, test } from "bun:test";
import { make, all, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountMcpDialog } from "./mcp-dialog.js";

function byLabel(node, label) {
	if (node.attributes?.["aria-label"] === label) return node;
	for (const kid of node.children ?? []) {
		const hit = byLabel(kid, label);
		if (hit) return hit;
	}
	return null;
}

function harness({ servers, failure } = {}) {
	const savedDocument = globalThis.document;
	let doc;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			doc.activeElement = n;
		};
		return n;
	};
	doc = {
		head: node("head"),
		body: node("body"),
		activeElement: null,
		createElement: node,
		getElementById: () => null,
	};
	globalThis.document = doc;
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit() {
			for (const fn of Array.from(listeners)) fn([]);
		},
	};
	mountState(node("div"), ctx);
	ctx.state.set("settings", {
		mcpServers: servers ?? [
			{ name: "alpha", transport: "stdio", command: "npx alpha" },
			{ name: "remote", transport: "http", url: "https://example.test/mcp" },
		],
	});
	const calls = [];
	ctx.command = async (name, payload) => {
		calls.push([name, payload]);
		if (failure) throw failure;
		return ctx.state.get("settings");
	};
	const invoker = node("input");
	invoker.focus();
	const dialog = mountMcpDialog(doc.body, ctx);
	dialog.dialog.open = false;
	dialog.dialog.showModal = () => {
		dialog.dialog.open = true;
	};
	dialog.dialog.close = () => {
		dialog.dialog.open = false;
		dialog.dialog.fire("close");
	};
	return {
		doc,
		ctx,
		calls,
		invoker,
		dialog,
		restore: () => (globalThis.document = savedDocument),
	};
}

test("opening mounts the pane's own rows with transport, toggle and Remove", () => {
	const h = harness();
	try {
		h.dialog.open();
		expect(h.dialog.dialog.open).toBe(true);
		expect(h.dialog.dialog.tagName).toBe("dialog");
		expect(h.dialog.dialog.attributes["aria-labelledby"]).toBe("mcp-dialog-title");
		const rows = all(h.dialog.body, "mcp-row");
		expect(rows).toHaveLength(2);
		expect(textOf(rows[0])).toContain("alpha");
		expect(textOf(rows[0])).toContain("Local");
		expect(textOf(rows[1])).toContain("remote");
		expect(textOf(rows[1])).toContain("Remote");
		expect(byLabel(h.dialog.dialog, "Enable or disable alpha")).not.toBeNull();
		expect(byLabel(h.dialog.dialog, "Remove alpha")).not.toBeNull();
		expect(h.dialog.dialog.listeners.keydown).toBeUndefined(); // Esc is native
	} finally {
		h.restore();
	}
});

test("toggling sends the whole server list with the change through settings.save", () => {
	const h = harness();
	try {
		h.dialog.open();
		byLabel(h.dialog.dialog, "Enable or disable alpha").click();
		expect(h.calls).toHaveLength(1);
		expect(h.calls[0][0]).toBe("settings.save");
		expect(h.calls[0][1].mcpServers).toEqual([
			{
				name: "alpha",
				transport: "stdio",
				command: "npx alpha",
				enabled: false,
			},
			{ name: "remote", transport: "http", url: "https://example.test/mcp" },
		]);
	} finally {
		h.restore();
	}
});

test("Remove needs two presses before the list loses the server", () => {
	const h = harness();
	try {
		h.dialog.open();
		const remove = byLabel(h.dialog.dialog, "Remove alpha");
		remove.click();
		expect(remove.textContent).toBe("Press again to remove");
		expect(h.calls).toHaveLength(0);
		remove.click();
		expect(h.calls[0]?.[1].mcpServers).toEqual([
			{ name: "remote", transport: "http", url: "https://example.test/mcp" },
		]);
	} finally {
		h.restore();
	}
});

test("a save refusal is drawn verbatim inside the dialog", async () => {
	const h = harness({
		failure: new Error("settings.save refused: ACL denied"),
	});
	try {
		h.dialog.open();
		byLabel(h.dialog.dialog, "Enable or disable alpha").click();
		await Bun.sleep(0);
		expect(h.dialog.refusal.textContent).toBe("settings.save refused: ACL denied");
		expect(h.dialog.dialog.open).toBe(true);
	} finally {
		h.restore();
	}
});

test("closing returns focus to the palette and clears the refusal", async () => {
	const h = harness({ failure: new Error("nope") });
	try {
		h.dialog.open();
		byLabel(h.dialog.dialog, "Enable or disable alpha").click();
		await Bun.sleep(0);
		h.dialog.close();
		expect(h.dialog.dialog.open).toBe(false);
		expect(h.doc.activeElement).toBe(h.invoker);
		expect(h.dialog.refusal.textContent).toBe("");
	} finally {
		h.restore();
	}
});
