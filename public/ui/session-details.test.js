import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { mount } from "./session-menu.js";
import { formatStats, formatTimes, mountDetails } from "./session-details.js";
import { all, find, make } from "./test-dom.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const STATS = {
	turns: 3, toolCalls: { write: 2, grep: 1 }, failedCalls: 1,
	tokensIn: 150, tokensOut: 20, firstAt: 1000, lastAt: 5000,
};
const REFUSAL = 'no worktree for "s1"; create one first';

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make };
	try { await fn(); } finally { globalThis.document = prev; }
}

async function withClipboard(writeText, fn) {
	const prevDoc = globalThis.document;
	const prevNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	globalThis.document = { createElement: make };
	Object.defineProperty(globalThis, "navigator", {
		configurable: true, writable: true, value: { clipboard: { writeText } },
	});
	try { await fn(); } finally {
		globalThis.document = prevDoc;
		if (prevNav) Object.defineProperty(globalThis, "navigator", prevNav);
		else delete globalThis.navigator;
	}
}

function harness(backend = {}) {
	const ctx = { subscribe() {}, state: null };
	const state = mountState({}, ctx);
	ctx.state = state;
	state.set("activeId", "s1");
	state.set("sessions", [{ id: "s1", title: "fixture", worktree: "/worktree", model: "model-x" }]);
	const calls = [];
	ctx.invoke = async (name, args) => {
		calls.push({ name, args });
		const value = backend[name];
		return typeof value === "function" ? await value(args) : value;
	};
	const root = make("div");
	const button = make("button");
	root.appendChild(button);
	mountDetails(button, ctx, root);
	const dialog = find(root, "session-details-dialog");
	dialog.open = false;
	dialog.showModal = () => { dialog.open = true; };
	dialog.close = () => { dialog.open = false; };
	return { state, root, calls, dialog, button };
}

const value = (root, key) =>
	all(root, "session-details-value").find((n) => n.dataset.detail === key).textContent;
const byName = (h, name) => h.calls.filter((c) => c.name === name);

test("formatStats and formatTimes render totals and the first/last stamps", () => {
	expect(formatStats(STATS)).toBe("3 turns · write×2, grep×1 · 1 failed · 150 in / 20 out");
	expect(formatTimes(STATS)).toBe(
		"First 1970-01-01T00:00:01.000Z · Last 1970-01-01T00:00:05.000Z",
	);
});

test("one open asks stats once and branch once, then fills every field", async () => {
	await withDoc(async () => {
		const h = harness({
			"session.stats": () => STATS,
			"worktree.branch": () => ({ ok: true, branch: "main" }),
		});
		expect(h.calls).toEqual([]);
		h.button.click();
		await tick();
		expect(h.dialog.open).toBe(true);
		expect(byName(h, "session.stats")).toEqual([{ name: "session.stats", args: { id: "s1" } }]);
		expect(byName(h, "worktree.branch")).toEqual([{ name: "worktree.branch", args: { id: "s1" } }]);
		expect(value(h.root, "title")).toBe("fixture");
		expect(value(h.root, "id")).toBe("s1");
		expect(value(h.root, "worktree")).toBe("/worktree");
		expect(value(h.root, "branch")).toBe("main");
		expect(value(h.root, "model")).toBe("model-x");
		const lines = all(h.root, "session-details-line");
		expect(lines[0].textContent).toBe("3 turns · write×2, grep×1 · 1 failed · 150 in / 20 out");
		expect(lines[1].textContent).toContain("1970-01-01T00:00:01.000Z");
		expect(find(h.root, "session-details-error").textContent).toBe("");
	});
});

test("a branch refusal is drawn verbatim in the dialog's own line", async () => {
	await withDoc(async () => {
		const h = harness({
			"session.stats": () => STATS,
			"worktree.branch": () => Promise.reject(new Error(REFUSAL)),
		});
		h.button.click();
		await tick();
		expect(find(h.root, "session-details-error").textContent).toBe(REFUSAL);
		expect(value(h.root, "branch")).toBe("—");
		expect(all(h.root, "session-details-line")[0].textContent).toContain("3 turns");
	});
});

test("a stats refusal is drawn verbatim too", async () => {
	await withDoc(async () => {
		const h = harness({
			"session.stats": () => Promise.reject(new Error("stats are unavailable")),
			"worktree.branch": () => ({ ok: true, branch: "main" }),
		});
		h.button.click();
		await tick();
		expect(find(h.root, "session-details-error").textContent).toBe("stats are unavailable");
		expect(value(h.root, "branch")).toBe("main");
	});
});

test("closing and reopening asks both commands again", async () => {
	await withDoc(async () => {
		const h = harness({
			"session.stats": () => STATS,
			"worktree.branch": () => ({ ok: true, branch: "main" }),
		});
		h.button.click();
		await tick();
		h.dialog.close();
		expect(h.dialog.open).toBe(false);
		h.button.click();
		await tick();
		expect(byName(h, "session.stats").length).toBe(2);
		expect(byName(h, "worktree.branch").length).toBe(2);
	});
});

test("copy buttons write the id and worktree; Escape is the native dialog's", async () => {
	const writes = [];
	await withClipboard((t) => { writes.push(t); return Promise.resolve(); }, async () => {
		const h = harness({ "session.stats": () => STATS, "worktree.branch": () => ({}) });
		h.button.click();
		await tick();
		expect(all(h.root, "session-details-copy").map((n) => n.dataset.copy)).toEqual(["id", "worktree"]);
		all(h.root, "session-details-copy")[1].click();
		await tick();
		expect(writes).toEqual(["/worktree"]);
		expect(h.button.focused).toBe(true);
		expect(h.dialog.listeners.keydown).toBeUndefined();
		find(h.root, "session-details-close").click();
		expect(h.dialog.open).toBe(false);
	});
});

test("the session menu's Details button owns the dialog and keeps the wiring class", async () => {
	await withDoc(async () => {
		const ctx = { subscribe() {}, state: null, invoke: async () => ({}) };
		const state = mountState({}, ctx);
		ctx.state = state;
		state.set("activeId", "s1");
		state.set("sessions", [{ id: "s1", worktree: "/w" }]);
		const root = make("div");
		mount(root, ctx);
		const btn = find(root, "session-details");
		expect(btn.textContent).toBe("Details");
		expect(find(root, "session-stats")).toBe(btn);
		expect(find(root, "session-details-dialog")).not.toBeNull();
	});
});
