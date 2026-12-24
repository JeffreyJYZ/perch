// A failed turn keeps its transcript note, never a spinning activity row. A retry starts fresh.
import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { harness } from "./transcript-activity.harness.js";

const FAIL = "turn failed: provider 429";

function start(h) {
	h.state.apply({ seq: 1, type: "status", turn: "running" });
	h.state.apply({ seq: 2, type: "item", item: { kind: "user", text: "Go" } });
}

test("running shows the activity row", () => {
	const h = harness();
	try {
		start(h);
		expect(h.row()).not.toBeNull();
		expect(textOf(h.row())).toContain("Thinking");
	} finally {
		h.restore();
	}
});

test("a failure note removes the activity row and keeps the transcript note", () => {
	const h = harness();
	try {
		start(h);
		expect(h.row()).not.toBeNull();
		h.state.apply({ seq: 3, type: "note", text: FAIL });
		// failure-removes-activity: the note stays, the row is detached from a real DOM.
		expect(textOf(h.root)).toContain(FAIL);
		expect(find(h.root, "tr-note")).not.toBeNull();
		expect(h.row()).toBeNull();
	} finally {
		h.restore();
	}
});

test("idle removes the activity row", () => {
	const h = harness();
	try {
		start(h);
		expect(h.row()).not.toBeNull();
		h.state.apply({ seq: 3, type: "status", turn: "idle" });
		expect(h.row()).toBeNull();
	} finally {
		h.restore();
	}
});

test("a later prompt shows THINKING again from the new running state", () => {
	const h = harness();
	try {
		start(h);
		h.state.apply({ seq: 3, type: "note", text: FAIL });
		h.state.apply({ seq: 4, type: "status", turn: "idle" });
		expect(h.row()).toBeNull();
		h.state.apply({ seq: 5, type: "status", turn: "running" });
		h.state.apply({ seq: 6, type: "item", item: { kind: "user", text: "try again" } });
		const row = h.row();
		expect(row).not.toBeNull();
		expect(row.getAttribute("data-phase")).toBe("thinking");
		expect(textOf(row)).toContain("Thinking");
	} finally {
		h.restore();
	}
});

test("a stale late event after failure does not re-add the row", () => {
	const h = harness();
	try {
		start(h);
		h.state.apply({ seq: 3, type: "note", text: FAIL });
		h.state.apply({ seq: 4, type: "status", turn: "idle" });
		// A late delta and an idle refresh both render again; neither may resurrect the row.
		h.state.apply({ seq: 5, type: "delta", id: "stale-r", text: "late" });
		expect(h.row()).toBeNull();
		h.state.set("cursor", 99);
		expect(h.row()).toBeNull();
	} finally {
		h.restore();
	}
});
