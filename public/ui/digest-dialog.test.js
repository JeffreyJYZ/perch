// The dialog renders only what stats.daily returned: a day without a stored cost
// has no cost row, and Home needs no active session to open it.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { compact, formatCost } from "./usage-format.js";
import {
	DIALOG_ID, INACTIVE_LINE, ZERO_WEEK_DAYS, drawDays, mountDigest,
} from "./digest-dialog.js";
import { quietRunLabel } from "./digest-range.js";

const CSS = readFileSync(new URL("./digest-dialog.css", import.meta.url), "utf8");
function rule(selector) {
	const clean = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
	const blocks = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
	const hit = blocks.find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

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
			`tokens in${compact(140)}`, `tokens out${compact(28)}`, `cost${formatCost(0.0042)}`,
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

test("a zero-only day renders one muted line instead of literal zero rows", () => {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const body = make("div");
		drawDays(globalThis.document, body, [{ date: "2026-01-01", sessions: 0 }]);
		expect(textOf(body)).toBe(`2026-01-01${INACTIVE_LINE}.`);
	} finally { globalThis.document = previous; }
});

test("a day with no stored field keeps its date and one inactive line", () => {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const body = make("div");
		drawDays(globalThis.document, body, [{ date: "2026-01-01" }]);
		expect(all(body, "digest-day")).toHaveLength(1);
		expect(textOf(body)).toBe(`2026-01-01${INACTIVE_LINE}.`);
	} finally { globalThis.document = previous; }
});

const zeroWeek = () => Array.from({ length: ZERO_WEEK_DAYS }, (_, i) => ({
	date: `2026-01-${String(i + 1).padStart(2, "0")}`,
	sessions: 0, userTurns: 0, assistantTurns: 0,
}));

test("a week of zero days collapses into one range line", () => {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const body = make("div");
		const days = zeroWeek();
		drawDays(globalThis.document, body, days);
		expect(all(body, "digest-day")).toHaveLength(0);
		expect(all(body, "digest-empty").map(textOf)).toEqual([
			quietRunLabel(days.map((day) => day.date), INACTIVE_LINE),
		]);
	} finally { globalThis.document = previous; }
});

test("one real day keeps its rows between two quiet runs", () => {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const body = make("div");
		const days = zeroWeek();
		days[3] = { ...days[3], sessions: 2, userTurns: 3, assistantTurns: 3 };
		drawDays(globalThis.document, body, days);
		expect(all(body, "digest-day")).toHaveLength(1);
		expect(all(body, "digest-empty").map(textOf)).toEqual([
			quietRunLabel(days.slice(0, 3).map((day) => day.date), INACTIVE_LINE),
			quietRunLabel(days.slice(4).map((day) => day.date), INACTIVE_LINE),
		]);
		expect(dayOf({ digest: { body } }, "2026-01-03")).toBeUndefined();
		expect(labels(dayOf({ digest: { body } }, "2026-01-04"))).toEqual([
			"sessions2", "user turns3", "assistant turns3",
		]);
	} finally { globalThis.document = previous; }
});

test("the dialog is 600px and the zero-state line is 13px muted", () => {
	expect(rule(".digest-dialog")).toContain("width: min(600px, calc(100vw - 48px))");
	const empty = rule(".digest-empty");
	expect(empty).toContain("font-size: var(--p-type-sm-size)");
	expect(empty).toContain("color: var(--p-dialog-muted)");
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

test("open focuses Close with preventScroll, never the heading; Esc left to the dialog", () => {
	const r = rig();
	try {
		r.digest.dialog.scrollTop = 80;
		r.digest.open();
		const heading = find(r.digest.dialog, "p-dialog-title");
		const close = find(r.digest.dialog, "p-dialog-close");
		expect(r.digest.dialog.open).toBe(true);
		expect(r.digest.dialog.methods).toContain("showModal");
		expect(close.focusedWith).toEqual({ preventScroll: true });
		expect(r.doc.activeElement).toBe(close);
		expect(heading.focusedWith).toBeUndefined(); // no focus ring on the heading
		expect(heading.tabIndex).toBeUndefined();
		expect(r.digest.dialog.scrollTop).toBe(0);
		expect(r.digest.dialog.listeners.keydown).toBeUndefined();
		r.digest.close();
		expect(r.digest.dialog.open).toBe(false);
	} finally { r.restore(); }
});
