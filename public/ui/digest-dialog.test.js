// The dialog renders only what stats.daily returned: a day without a stored cost
// has no cost row, and Home needs no active session to open it.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { DIALOG_ID, drawDays, mountDigest } from "./digest-dialog.js";

const full = {
	date: "2026-01-07", sessions: 2, userTurns: 3, assistantTurns: 3,
	tokensIn: 140, tokensOut: 28, cost: 0.0042,
};
const thin = { date: "2026-01-06", sessions: 1, userTurns: 1, assistantTurns: 1 };

function rig({ answer = { ok: true, days: [thin, full] }, failWith = null } = {}) {
	const previous = globalThis.document;
	let doc;
	const create = (tag) => {
		const node = make(tag);
		node.focus = (options) => {
			doc.activeElement = node;
			node.focusedWith = options;
		};
		if (tag === "dialog") {
			node.open = false;
			node.methods = [];
			node.showModal = () => { node.methods.push("showModal"); node.open = true; };
			node.close = () => { node.methods.push("close"); node.open = false; node.fire("close"); };
		}
		return node;
	};
	doc = { head: make("head"), body: make("body"), activeElement: null, createElement: create };
	globalThis.document = doc;
	const calls = [];
	const ctx = {
		state: { get: () => undefined }, // no activeId: a digest must work on Home
		invoke: async (name, args, options) => {
			calls.push([name, args]);
			if (failWith) {
				options?.onFailure?.(failWith);
				return undefined;
			}
			return structuredClone(answer);
		},
	};
	const digest = mountDigest(ctx);
	doc.body.appendChild(digest.dialog);
	return { doc, ctx, calls, digest, restore() { globalThis.document = previous; } };
}

const dayOf = (r, date) =>
	all(r.digest.body, "digest-day").find((day) => textOf(find(day, "digest-day-title")) === date);
const labels = (day) => all(day, "digest-row").map(textOf);
const flush = () => Bun.sleep(0);

test("open asks stats.daily once and draws labelled totals for each day", async () => {
	const r = rig();
	try {
		r.digest.open();
		await flush();
		expect(r.digest.dialog.tagName).toBe("dialog");
		expect(r.digest.dialog.id).toBe(DIALOG_ID);
		expect(r.calls).toEqual([["stats.daily", {}]]);
		expect(labels(dayOf(r, "2026-01-07"))).toEqual([
			"sessions2", "user turns3", "assistant turns3",
			"tokens in140", "tokens out28", "cost0.0042",
		]);
		expect(r.doc.head.children.map((link) => link.href)).toContain("/ui/digest-dialog.css");
	} finally { r.restore(); }
});

test("digest omits a missing field instead of drawing a fabricated zero", async () => {
	const r = rig();
	try {
		r.digest.open();
		await flush();
		const labelsOfThinDay = labels(dayOf(r, "2026-01-06"));
		expect(labelsOfThinDay).toEqual(["sessions1", "user turns1", "assistant turns1"]);
		// Digest omits a missing field instead of drawing a fabricated zero:
		expect(labelsOfThinDay.some((row) => row.startsWith("cost"))).toBe(false);
		expect(textOf(dayOf(r, "2026-01-06"))).not.toContain("cost");
	} finally { r.restore(); }
});

test("drawDays leaves out absent fields on a bare object too", () => {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const body = make("div");
		drawDays(globalThis.document, body, [{ date: "2026-01-01", sessions: 0 }]);
		expect(textOf(body)).toBe("2026-01-01sessions0");
	} finally { globalThis.document = previous; }
});

test("a refusal is the dialog's own line and a reopen retries", async () => {
	const r = rig({ failWith: "stats.daily refused: offline" });
	try {
		r.digest.open();
		await flush();
		expect(r.digest.error.textContent).toBe("stats.daily refused: offline");
		r.digest.close();
		expect(r.digest.error.textContent).toBe("");
		r.digest.open();
		await flush();
		expect(r.calls).toHaveLength(2);
	} finally { r.restore(); }
});

test("open is showModal with focus on the title, Esc left to the dialog", () => {
	const r = rig();
	try {
		r.digest.dialog.scrollTop = 80;
		r.digest.open();
		expect(r.digest.dialog.open).toBe(true);
		expect(r.digest.dialog.methods).toContain("showModal");
		expect(find(r.digest.dialog, "eyebrow").focusedWith).toEqual({ preventScroll: true });
		expect(r.doc.activeElement).toBe(find(r.digest.dialog, "eyebrow"));
		expect(r.digest.dialog.scrollTop).toBe(0);
		expect(r.digest.dialog.listeners.keydown).toBeUndefined();
		r.digest.close();
		expect(r.digest.dialog.open).toBe(false);
	} finally { r.restore(); }
});
