// The backend→page channel at the real boot seam. Stubbed ui.state, fake DOM, no app launch.
import { expect, test } from "bun:test";
import { all } from "./test-dom.js";
import { harness, UI_REFUSAL } from "./app.harness.js";
import { scaleOf } from "./theme.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

async function tickAll(h) {
	for (const timer of h.timers) timer();
	await Bun.sleep(0);
}

function scaleWrites(h) {
	const writes = [];
	h.documentElement.style.setProperty = (key, value) => writes.push([key, value]);
	return writes;
}

test("ui.state applies a changed scale and never rewrites an unchanged one", async () => {
	let answer = { theme: "dark", fontSize: 18, pending: [] };
	const h = harness({ uiState: () => answer });
	try {
		await boot();
		await Bun.sleep(0);
		const writes = scaleWrites(h);
		await tickAll(h);
		expect(writes).toEqual([["--scale", scaleOf(18)]]);
		await tickAll(h);
		expect(writes).toHaveLength(1); // a duplicate tick writes nothing
		answer = { theme: "dark", fontSize: 12, pending: [] };
		await tickAll(h);
		expect(writes).toEqual([
			["--scale", scaleOf(18)],
			["--scale", scaleOf(12)],
		]);
	} finally {
		h.restore();
	}
});

test("two ticks after one push open the surface exactly once", async () => {
	const pending = [{ id: "a1", action: "settings.open" }];
	const h = harness({ uiState: () => ({ theme: "dark", pending }) });
	try {
		await boot();
		await Bun.sleep(0);
		let hidden = true;
		let opens = 0;
		Object.defineProperty(h.nodes.settings, "hidden", {
			configurable: true,
			get: () => hidden,
			set(value) {
				hidden = value;
				if (value === false) opens++;
			},
		});
		await tickAll(h);
		await tickAll(h);
		expect(opens).toBe(1);
		expect(h.nodes.settings.hidden).toBe(false);
	} finally {
		h.restore();
	}
});

test("a failed ui.state writes no note, no banner and is not retried by the tick", async () => {
	const h = harness({ failUiState: true });
	try {
		await boot();
		await Bun.sleep(0);
		const notesBefore = all(h.nodes.transcript, "tr-note").length;
		await tickAll(h);
		expect(all(h.nodes.transcript, "tr-note").length).toBe(notesBefore);
		expect(h.nodes.banner.textContent).toBe("");
		expect(JSON.stringify(h.calls)).not.toContain(UI_REFUSAL);
		const asks = h.calls.filter(([ns, name]) => ns === "app.invoke" && name === "ui.state");
		expect(asks).toHaveLength(1); // one tick, one ask, no retry
	} finally {
		h.restore();
	}
});

test("a hidden document asks at most once every five seconds", async () => {
	const h = harness({ uiState: () => ({ theme: "dark", pending: [] }) });
	try {
		await boot();
		await Bun.sleep(0);
		h.document.visibilityState = "hidden";
		await tickAll(h);
		await tickAll(h);
		const asks = h.calls.filter(([ns, name]) => ns === "app.invoke" && name === "ui.state");
		expect(asks).toHaveLength(1);
	} finally {
		h.restore();
	}
});
