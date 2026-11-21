// Stream lane: the measured turn draws one assistant card and one reasoning disclosure.
// The draft is replaced by the persisted items, never left beside them.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { ANSWER, JOURNAL, REASONING } from "./stream-fixture.js";

function harness() {
	const previous = globalThis.document;
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
	};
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
	mountTranscript(root, ctx);
	return { root, state, restore: () => (globalThis.document = previous) };
}

test("the measured turn draws one assistant card and one reasoning disclosure", () => {
	const h = harness();
	try {
		let draft = null;
		for (const event of JOURNAL) {
			h.state.apply(event);
			// The answer card never inherits the reasoning stream at any point.
			for (const card of all(h.root, "tr-assistant")) {
				expect(textOf(card)).not.toContain("The user wants");
			}
			if (event.type === "delta" && event.id === "round-1") draft = all(h.root, "tr-assistant")[0];
		}
		const cards = all(h.root, "tr-assistant");
		const disclosures = all(h.root, "tr-reasoning");
		expect(cards.length).toBe(1);
		expect(disclosures.length).toBe(1);
		expect(String(disclosures[0].tagName).toLowerCase()).toBe("details");
		// The persisted item replaced the draft in place: one node, still the one drawn live.
		expect(cards[0]).toBe(draft);
		expect(textOf(find(cards[0], "tr-markdown"))).toBe(ANSWER);
		expect(textOf(find(disclosures[0], "tr-markdown"))).toBe(REASONING);
		expect(h.root.children.indexOf(disclosures[0])).toBeLessThan(
			h.root.children.indexOf(cards[0]),
		);
		const text = textOf(h.root);
		expect(text).not.toContain(REASONING + ANSWER);
		expect(text.split(REASONING).length - 1).toBe(1);
		expect(text.split(ANSWER).length - 1).toBe(1);
	} finally {
		h.restore();
	}
});

test("the persisted pair leaves no draft item behind in state", () => {
	const h = harness();
	try {
		for (const event of JOURNAL) h.state.apply(event);
		expect(h.state.items.map((item) => item.kind)).toEqual(["user", "reasoning", "assistant"]);
		expect(h.state.drafts).toEqual([]);
		expect(h.state.streamLine).toBe("");
	} finally {
		h.restore();
	}
});
