import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { mount } from "./session-menu.js";
import { formatStats, formatTimes, mountDetails } from "./session-details.js";
import { all, find, make, textNode, textOf } from "./test-dom.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const STATS = {
	turns: 3, toolCalls: { write: 2, grep: 1 }, failedCalls: 1,
	tokensIn: 150, tokensOut: 20, firstAt: 1000, lastAt: 5000,
};
const REFUSAL = 'no worktree for "s1"; create one first';
const LONG_PATH = "/Users/jyz/dev/apps/perch-crust/worktrees/wave68-keychain-and-details";

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make, createTextNode: textNode };
	try { await fn(); } finally { globalThis.document = prev; }
}

async function withClipboard(writeText, fn) {
	const prevDoc = globalThis.document;
	const prevNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	globalThis.document = { createElement: make, createTextNode: textNode };
	Object.defineProperty(globalThis, "navigator", {
		configurable: true, writable: true, value: { clipboard: { writeText } },
	});
	try { await fn(); } finally {
		globalThis.document = prevDoc;
		if (prevNav) Object.defineProperty(globalThis, "navigator", prevNav);
		else delete globalThis.navigator;
	}
}

function harness(backend = {}, worktree = "/worktree") {
	const ctx = { subscribe() {}, state: null };
	const state = mountState({}, ctx);
	ctx.state = state;
	state.set("activeId", "s1");
	state.set("sessions", [{ id: "s1", title: "fixture", worktree, model: "model-x" }]);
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
	textOf(all(root, "session-details-value").find((n) => n.dataset.detail === key));
const metric = (root, key) =>
	all(root, "session-details-metric-value").find((n) => n.dataset.detail === key).textContent;
const byName = (h, name) => h.calls.filter((c) => c.name === name);

test("formatStats and formatTimes render totals and the first/last stamps", () => {
	expect(formatStats(STATS)).toBe("3 turns · write×2, grep×1 · 1 failed · 150 in / 20 out");
	expect(formatTimes(STATS)).toBe(
		"First 1970-01-01T00:00:01.000Z · Last 1970-01-01T00:00:05.000Z",
	);
});

test("one open asks stats once and branch once, then fills every field and metric", async () => {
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
		expect(metric(h.root, "turns")).toBe("3");
		expect(metric(h.root, "tools")).toBe("write×2, grep×1");
		expect(metric(h.root, "failed")).toBe("1");
		expect(metric(h.root, "tokensIn")).toBe("150");
		expect(metric(h.root, "tokensOut")).toBe("20");
		expect(value(h.root, "first")).toBe("1970-01-01T00:00:01.000Z");
		expect(value(h.root, "last")).toBe("1970-01-01T00:00:05.000Z");
		expect(find(h.root, "session-details-error").textContent).toBe("");
	});
});

test("the stats block has the five labelled metrics", async () => {
	await withDoc(async () => {
		const h = harness({ "session.stats": () => STATS, "worktree.branch": () => ({}) });
		expect(all(h.root, "session-details-metric-label").map((n) => n.textContent)).toEqual([
			"Turns", "Tools", "Failed", "Tokens in", "Tokens out",
		]);
		expect(find(h.root, "session-details-stats").children).toHaveLength(5);
	});
});

test("a branch refusal is drawn verbatim and leaves the metrics intact", async () => {
	await withDoc(async () => {
		const h = harness({
			"session.stats": () => STATS,
			"worktree.branch": () => Promise.reject(new Error(REFUSAL)),
		});
		h.button.click();
		await tick();
		expect(find(h.root, "session-details-error").textContent).toBe(REFUSAL);
		expect(value(h.root, "branch")).toBe("—");
		expect(metric(h.root, "turns")).toBe("3");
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
		expect(metric(h.root, "turns")).toBe("—");
	});
});

test("closing and reopening asks both commands again", async () => {
	await withDoc(async () => {
		const h = harness({ "session.stats": () => STATS, "worktree.branch": () => ({}) });
		h.button.click();
		await tick();
		h.dialog.close();
		expect(h.dialog.open).toBe(false);
		h.button.click();
		await tick();
		expect(byName(h, "session.stats")).toHaveLength(2);
		expect(byName(h, "worktree.branch")).toHaveLength(2);
	});
});

test("a long worktree path wraps at separators, never mid-word", async () => {
	await withDoc(async () => {
		const h = harness({ "session.stats": () => STATS, "worktree.branch": () => ({}) }, LONG_PATH);
		h.button.click();
		await tick();
		const path = all(h.root, "session-details-value").find((n) => n.dataset.detail === "worktree");
		expect(path.children.filter((kid) => kid.tagName === "wbr"))
			.toHaveLength(LONG_PATH.split("/").length - 1);
		expect(textOf(path)).toBe(LONG_PATH);
	});
});

test("copy buttons write id and worktree; Escape and focus return stay native", async () => {
	const writes = [];
	await withClipboard((t) => { writes.push(t); return Promise.resolve(); }, async () => {
		const h = harness({ "session.stats": () => STATS, "worktree.branch": () => ({}) });
		h.button.click();
		await tick();
		expect(all(h.root, "session-details-copy").map((n) => n.dataset.copy)).toEqual(["id", "worktree"]);
		all(h.root, "session-details-copy")[1].click();
		await tick();
		expect(writes).toEqual(["/worktree"]);
		expect(find(h.root, "eyebrow").focused).toBe(true);
		expect(h.button.focused).toBeUndefined();
		expect(h.dialog.listeners.keydown).toBeUndefined();
		expect(h.dialog.listeners.cancel).toBeUndefined();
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
