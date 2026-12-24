import { expect, test } from "bun:test";
import {
	HISTORY_CAP,
	HISTORY_KEY,
	appendHistory,
	activeKey,
	mountHistory,
	readHistory,
} from "./prompt-history.js";
import { make } from "./test-dom.js";

function storage(initial = {}) {
	const data = new Map(Object.entries(initial));
	return {
		getItem: (k) => (data.has(k) ? data.get(k) : null),
		setItem: (k, v) => data.set(k, String(v)),
	};
}

function harness(seed = {}) {
	const prev = globalThis.localStorage;
	const ls = storage(seed);
	globalThis.localStorage = ls;
	let worktree = "/work";
	const ctx = {
		state: {
			get: (k) =>
				({ activeId: "s1", sessions: [{ id: "s1", worktree }] })[k],
		},
	};
	const ta = make("textarea");
	ta.value = "";
	ta.selectionStart = 0;
	return {
		ta,
		ls,
		h: mountHistory(ta, ctx, () => activeKey(ctx)),
		setWorktree(next) {
			worktree = next;
		},
		restore() {
			globalThis.localStorage = prev;
		},
	};
}

const press = (key) => ({ key, preventDefault() {} });

test("ArrowUp recalls newest then older; ArrowDown walks forward and restores the draft", () => {
	const r = harness({ [HISTORY_KEY]: JSON.stringify({ "/work": ["older", "newer"] }) });
	try {
		expect(r.h.onKey(press("ArrowUp"))).toBe(true);
		expect(r.ta.value).toBe("newer");
		expect(r.h.onKey(press("ArrowUp"))).toBe(true);
		expect(r.ta.value).toBe("older");
		expect(r.h.onKey(press("ArrowDown"))).toBe(true);
		expect(r.ta.value).toBe("newer");
		expect(r.h.onKey(press("ArrowDown"))).toBe(true);
		expect(r.ta.value).toBe("");
		expect(r.h.state().active).toBeNull();
	} finally {
		r.restore();
	}
});

test("Escape restores the draft that was typed before recall", () => {
	const r = harness({ [HISTORY_KEY]: JSON.stringify({ "/work": ["older", "newer"] }) });
	try {
		r.ta.value = "half-written";
		expect(r.h.onKey(press("ArrowUp"))).toBe(true);
		expect(r.ta.value).toBe("newer");
		expect(r.h.onKey(press("Escape"))).toBe(true);
		expect(r.ta.value).toBe("half-written");
		expect(r.h.onKey(press("Escape"))).toBe(false);
		expect(r.ta.value).toBe("half-written");
	} finally {
		r.restore();
	}
});

test("a multiline draft never triggers recall, so caret keys stay with the textarea", () => {
	const r = harness({ [HISTORY_KEY]: JSON.stringify({ "/work": ["older", "newer"] }) });
	try {
		r.ta.value = "line one\nline two";
		r.ta.selectionStart = 0;
		expect(r.h.onKey(press("ArrowUp"))).toBe(false);
		expect(r.ta.value).toBe("line one\nline two");
		r.ta.selectionStart = 9;
		expect(r.h.onKey(press("ArrowDown"))).toBe(false);
		expect(r.ta.value).toBe("line one\nline two");
	} finally {
		r.restore();
	}
});

test("history is per worktree, deduped and capped at the named constant", () => {
	const r = harness();
	try {
		r.h.record("hello");
		r.h.record("hello");
		r.setWorktree("/other");
		r.h.record("elsewhere");
		const all = JSON.parse(r.ls.getItem(HISTORY_KEY));
		expect(all["/work"]).toEqual(["hello"]);
		expect(all["/other"]).toEqual(["elsewhere"]);
		let capped = {};
		for (let i = 0; i < HISTORY_CAP + 5; i++) capped = appendHistory(capped, "/work", `p${i}`);
		expect(capped["/work"]).toHaveLength(HISTORY_CAP);
		expect(capped["/work"][0]).toBe("p5");
		r.setWorktree("/work");
		expect(readHistory()["/work"]).toEqual(["hello"]);
	} finally {
		r.restore();
	}
});
