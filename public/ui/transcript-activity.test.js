// Live activity row: a running turn shows THINKING, then an expanded REASONING disclosure,
// then hands over to a tool card or assistant draft. Reduced motion keeps the label static.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

function harness({ reduce = false } = {}) {
	const previousDoc = globalThis.document;
	const previousMatch = globalThis.matchMedia;
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
		documentElement: make("html"),
	};
	globalThis.matchMedia = (query) => ({ matches: reduce && query.includes("prefers-reduced-motion") });
	const ctx = {
		subs: new Set(),
		subscribe(fn) {
			this.subs.add(fn);
			return () => this.subs.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(this.subs)) fn(keys);
		},
	};
	const state = mountState({}, ctx);
	const root = make("div");
	root.clientHeight = 500;
	root.scrollHeight = 600;
	root.scrollTop = 100;
	const view = mountTranscript(root, ctx);
	return {
		root,
		state,
		view,
		row: () => find(root, "tr-activity"),
		anchor: () => find(root, "tr-follow-anchor"),
		restore() {
			globalThis.document = previousDoc;
			globalThis.matchMedia = previousMatch;
		},
	};
}

function start(h) {
	h.state.apply({ seq: 1, type: "status", turn: "running" });
	h.state.apply({ seq: 2, type: "item", item: { kind: "user", text: "Go" } });
}

test("an empty running turn shows THINKING with three animated dots", () => {
	const h = harness();
	try {
		start(h);
		const row = h.row();
		expect(row).not.toBeNull();
		expect(row.getAttribute("data-phase")).toBe("thinking");
		expect(textOf(row)).toContain("THINKING");
		expect(all(row, "tr-activity-dot").length).toBe(3);
		expect(all(row, "is-animated").length).toBe(1);
		expect(h.root.children.indexOf(row)).toBe(h.root.children.indexOf(h.anchor()) - 1);
	} finally {
		h.restore();
	}
});

test("THINKING gives way to an expanded REASONING disclosure on the first delta", () => {
	const h = harness();
	try {
		start(h);
		expect(h.row().getAttribute("data-phase")).toBe("thinking");
		h.state.apply({ seq: 3, type: "delta", id: "round-r", text: "We need" });
		// THINKING->REASONING transfer: the same single row changes phase; THINKING is gone.
		expect(h.row().getAttribute("data-phase")).toBe("reasoning");
		expect(textOf(h.row())).not.toContain("THINKING");
		const details = find(h.root, "tr-activity-reasoning");
		expect(details).not.toBeNull();
		expect(details.getAttribute("open")).toBe("");
		expect(textOf(details)).toContain("REASONING");
		expect(textOf(details)).toContain("We need");
		// The settled disclosure is hidden behind the live row, not drawn twice.
		expect(all(h.root, "tr-reasoning")[0].hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("a tool card removes both phases of the activity row", () => {
	const h = harness();
	try {
		start(h);
		h.state.apply({ seq: 3, type: "delta", id: "round-r", text: "checking the repo" });
		expect(h.row()).not.toBeNull();
		// Tool-removes-activity: the tool card takes over, so no THINKING and no REASONING row.
		h.state.apply({ seq: 4, type: "item", item: { kind: "tool", name: "bash", status: "running" } });
		expect(h.row()).toBeNull();
		expect(all(h.root, "tr-activity-reasoning").length).toBe(0);
		expect(textOf(h.root)).not.toContain("THINKING");
		expect(find(h.root, "tr-tool")).not.toBeNull();
		expect(all(h.root, "tr-reasoning")[0].hidden).toBe(false);
	} finally {
		h.restore();
	}
});

test("an assistant draft takes over from the activity row too", () => {
	const h = harness();
	try {
		start(h);
		h.state.apply({ seq: 3, type: "delta", id: "round-r", text: "drafting" });
		expect(h.row()).not.toBeNull();
		h.state.apply({ seq: 4, type: "delta", id: "round-1", text: "Hello" });
		expect(h.row()).toBeNull();
		expect(textOf(find(h.root, "tr-assistant"))).toContain("Hello");
	} finally {
		h.restore();
	}
});

test("idle removes the row and restores the settled reasoning item", () => {
	const h = harness();
	try {
		start(h);
		h.state.apply({ seq: 3, type: "delta", id: "round-r", text: "live" });
		expect(h.row()).not.toBeNull();
		h.state.apply({ seq: 4, type: "status", turn: "idle" });
		expect(h.row()).toBeNull();
		expect(all(h.root, "tr-activity-reasoning").length).toBe(0);
		expect(all(h.root, "tr-reasoning")[0].hidden).toBe(false);
	} finally {
		h.restore();
	}
});

test("settled reasoning collapses unless the person opened the disclosure", () => {
	const h = harness();
	try {
		start(h);
		h.state.apply({ seq: 3, type: "delta", id: "round-r", text: "out loud" });
		expect(find(h.root, "tr-activity-reasoning").getAttribute("open")).toBe("");
		h.state.apply({ seq: 4, type: "item", item: { kind: "reasoning", text: "out loud" } });
		expect(find(h.root, "tr-activity-reasoning").getAttribute("open")).toBeUndefined();
		find(find(h.root, "tr-activity-reasoning"), "tr-label").click();
		expect(find(h.root, "tr-activity-reasoning").getAttribute("open")).toBe("");
		h.state.apply({ seq: 5, type: "note", text: "still running" });
		expect(find(h.root, "tr-activity-reasoning").getAttribute("open")).toBe("");
	} finally {
		h.restore();
	}
});

test("reduced motion yields a static THINKING with no animation class", () => {
	const h = harness({ reduce: true });
	try {
		start(h);
		expect(textOf(h.row())).toContain("THINKING");
		expect(all(h.root, "is-animated").length).toBe(0);
		expect(all(h.root, "tr-activity-dot").length).toBe(0);
	} finally {
		h.restore();
	}
});

test("the row stays at the tail without moving settled items as deltas arrive", () => {
	const h = harness();
	try {
		start(h);
		const user = find(h.root, "tr-user");
		const before = h.root.children.indexOf(user);
		const row = h.row();
		h.state.apply({ seq: 3, type: "delta", id: "round-r", text: "live" });
		expect(h.root.children.indexOf(user)).toBe(before);
		expect(h.root.children.indexOf(h.row())).toBe(h.root.children.indexOf(h.anchor()) - 1);
		expect(row).toBe(h.row()); // same node, no re-append churn
	} finally {
		h.restore();
	}
});

test("activity CSS opts into motion only where motion is allowed", () => {
	const css = readFileSync(new URL("./transcript-activity.css", import.meta.url), "utf8");
	expect(css).toContain("@media (prefers-reduced-motion: no-preference)");
	expect(css).toContain('[data-motion="reduce"] .tr-activity-dot { animation: none; }');
});
