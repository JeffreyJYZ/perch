// The App Reload row must reuse the palette's one effect: one note, the count, the backend's
// refusal verbatim. No DOM, no app launch, no network.
import { expect, test } from "bun:test";
import { createMenuNav } from "./menu-nav.js";

function harness({ answer = { ok: true, servers: 3 }, fail } = {}) {
	const saved = globalThis.window;
	const invoked = [];
	globalThis.window = {
		crust: {
			async invoke(name) {
				invoked.push(name);
				if (fail) throw new Error(fail);
				return answer;
			},
		},
	};
	const store = { items: [] };
	const ctx = {
		state: {
			get: (key) => store[key],
			set: (key, value) => {
				store[key] = value;
			},
		},
	};
	const nav = createMenuNav({ ctx, controls: {}, openSession: () => {} });
	return { nav, invoked, store, restore: () => { globalThis.window = saved; } };
}

test("the App Reload row parks one effect that draws the counted note", async () => {
	const h = harness();
	try {
		expect(h.nav("config.reload")).toBe(true);
		await Bun.sleep(0);
		expect(h.invoked).toEqual(["config.reload"]);
		expect(h.store.items).toEqual([{ kind: "note", text: "Configuration reloaded: 3 MCP servers, 0 skills." }]);
	} finally {
		h.restore();
	}
});

test("a refused reload draws the backend sentence, not a count", async () => {
	const h = harness({ fail: "settings.json is unreadable" });
	try {
		expect(h.nav("config.reload")).toBe(true);
		await Bun.sleep(0);
		expect(h.store.items).toEqual([{ kind: "note", text: "settings.json is unreadable" }]);
	} finally {
		h.restore();
	}
});
