// The one recorder sits in openSession, so every open path feeds it. No app launch.
import { expect, test } from "bun:test";
import { find } from "./test-dom.js";
import { harness } from "./app.harness.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot, sessionHistory } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

function titlesOf(node, out = []) {
	if (String(node.className).split(/\s+/).includes("session-title")) out.push(node);
	for (const kid of node.children ?? []) titlesOf(kid, out);
	return out;
}

test("boot and the rail feed the same session-history recorder", async () => {
	const h = harness({
		sessions: [
			{ id: "a", title: "Alpha" },
			{ id: "b", title: "Beta" },
		],
	});
	const bridge = globalThis.window.crust.invoke;
	globalThis.window.crust.invoke = async (name, args, options) => {
		if (name === "session.open") return { items: [], queue: [] };
		if (name === "poll") return { cursor: 0 };
		return bridge(name, args, options);
	};
	sessionHistory.clear();
	try {
		await boot();
		await Bun.sleep(0);
		expect(sessionHistory.entries).toEqual(["a"]);
		const rows = titlesOf(h.nodes.sidebar);
		const beta = rows.find((row) => row.textContent === "Beta");
		expect(beta).toBeDefined();
		beta.click();
		await Bun.sleep(0);
		expect(sessionHistory.entries).toEqual(["a", "b"]);
		expect(find(h.nodes.sidebar, "session-title")).not.toBeNull();
	} finally {
		h.restore();
	}
});
