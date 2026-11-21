// The palette row is only an entry: it issues mcp.open through the same commander
// and stays open so the native dialog can hand focus back to its combobox.

import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountPalette } from "./palette.js";
import { createCommander } from "./commands.js";

function harness() {
	const savedDocument = globalThis.document;
	const prompt = make("textarea");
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
		getElementById: (id) => (id === "prompt" ? prompt : null),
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
		mcpServers: [{ name: "alpha", transport: "stdio", command: "npx alpha" }],
	});
	const commander = createCommander({
		ctx,
		invoke: async () => undefined,
		note: () => {},
		controls: {
			poll: { clear() {}, stop() {}, wake() {}, cursorFor: () => 0 },
		},
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	const issued = [];
	ctx.command = (name, payload) => {
		issued.push([name, payload]);
		return commander(name, payload);
	};
	const palette = mountPalette(node("div"), ctx);
	palette.mcpDialog.dialog.open = false;
	palette.mcpDialog.dialog.showModal = () => {
		palette.mcpDialog.dialog.open = true;
	};
	palette.mcpDialog.dialog.close = () => {
		palette.mcpDialog.dialog.open = false;
		palette.mcpDialog.dialog.fire("close");
	};
	return {
		doc,
		ctx,
		palette,
		issued,
		restore: () => (globalThis.document = savedDocument),
	};
}

test("the MCP servers row opens the dialog while the palette keeps focus", async () => {
	const h = harness();
	try {
		h.palette.open();
		expect(h.doc.activeElement).toBe(h.palette.input);
		h.palette.input.value = "mcp";
		h.palette.input.fire("input");
		expect(h.palette.rows()).toHaveLength(1);
		expect(textOf(h.palette.rows()[0])).toContain("MCP servers");
		h.palette.rows()[0].fire("click");
		await Bun.sleep(0);
		expect(h.issued).toContainEqual(["mcp.open", {}]);
		expect(h.palette.mcpDialog.dialog.open).toBe(true);
		expect(h.palette.isOpen()).toBe(true);
		expect(h.doc.activeElement).toBe(h.palette.input);
	} finally {
		h.restore();
	}
});

test("closing the dialog hands focus back to the palette", async () => {
	const h = harness();
	try {
		h.palette.open();
		h.palette.input.value = "mcp";
		h.palette.input.fire("input");
		h.palette.rows()[0].fire("click");
		await Bun.sleep(0);
		h.palette.mcpDialog.close();
		expect(h.palette.mcpDialog.dialog.open).toBe(false);
		expect(h.doc.activeElement).toBe(h.palette.input);
		expect(h.palette.isOpen()).toBe(true);
	} finally {
		h.restore();
	}
});

test("mcp.open reaches the mounted dialog through the commander", async () => {
	const opened = [];
	const ctx = { state: { get: () => null } };
	const commander = createCommander({
		ctx,
		invoke: async () => undefined,
		note: () => {},
		controls: {},
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	ctx.mcpDialog = { open: () => opened.push(true) };
	await commander("mcp.open");
	expect(opened).toHaveLength(1);
});
