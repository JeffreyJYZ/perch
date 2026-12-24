import { expect, test } from "bun:test";
import { mount } from "./debug-bar.js";
import { all, find, make, textOf } from "./test-dom.js";

const row = (sec, level, source, event, msg) => ({
	ts: `2026-11-20T10:00:0${sec}.000Z`, level, source, event, msg, pid: 1, seq: sec,
});
const lines = [
	row(0, "info", "app", "dispatch session.list ok", "listed"),
	row(1, "warn", "bridge", "bridge.invoke", "slow"),
];
const flush = async () => {
	for (let i = 0; i < 4; i++) await Promise.resolve();
};

function rig({ panel = { paths: ["/Users/jyz/perch-log.txt"] }, writeError = null } = {}) {
	const previous = globalThis.document, w0 = globalThis.window;
	const si0 = globalThis.setInterval, ci0 = globalThis.clearInterval;
	const calls = [];
	const writes = [];
	globalThis.document = { createElement: make, head: make("head"), visibilityState: "visible" };
	globalThis.setInterval = () => 1;
	globalThis.clearInterval = () => {};
	globalThis.window = {
		crust: {
			invoke: async (ns, cmd, args) => {
				calls.push([ns, cmd, args]);
				if (ns === "dialog" && cmd === "savePanel") return structuredClone(panel);
				if (ns === "fs" && cmd === "writeTextFile") {
					writes.push(args);
					if (writeError) throw new Error(writeError);
					return { ok: true };
				}
				if (ns === "logging" && cmd === "tail") return { records: structuredClone(lines) };
				throw new Error(`unexpected invoke ${ns}:${cmd}`);
			},
		},
	};
	const root = make("div");
	const bar = mount(root, null);
	return {
		bar, calls, writes, root,
		save: () => find(root, "debug-save").click(),
		status: () => textOf(find(root, "debug-status")),
		restore() {
			globalThis.document = previous;
			globalThis.window = w0;
			globalThis.setInterval = si0;
			globalThis.clearInterval = ci0;
		},
	};
}

test("Save picks a path then writes the visible rows as text", async () => {
	const r = rig();
	try {
		r.bar.toggle();
		await flush();
		const source = find(r.root, "debug-source");
		source.value = "bridge";
		source.fire("change");
		expect(all(r.root, "debug-row")).toHaveLength(1);
		r.save();
		await flush();
		expect(r.calls.slice(1)).toEqual([
			["dialog", "savePanel", { suggestedName: "perch-log.txt" }],
			[
				"fs",
				"writeTextFile",
				{
					path: "/Users/jyz/perch-log.txt",
					contents: "10:00:01.000 · warn · bridge · bridge.invoke · slow",
				},
			],
		]);
		expect(r.writes).toHaveLength(1);
		expect(r.status()).toBe("Saved 1 lines to /Users/jyz/perch-log.txt.");
	} finally {
		r.restore();
	}
});

test("a cancelled panel produces zero writes and says nothing", async () => {
	const r = rig({ panel: { paths: [] } });
	try {
		r.bar.toggle();
		await flush();
		r.save();
		await flush();
		expect(r.calls.map(([ns, cmd]) => `${ns}:${cmd}`)).toEqual([
			"logging:tail",
			"dialog:savePanel",
		]);
		// cancelled panel produces zero writes
		expect(r.writes).toHaveLength(0);
		expect(r.status()).toBe("");
	} finally {
		r.restore();
	}
});

test("a refused write draws the backend sentence verbatim", async () => {
	const r = rig({ writeError: "outside-scope: /etc/passwd is outside fs.scope" });
	try {
		r.bar.toggle();
		await flush();
		r.save();
		await flush();
		expect(r.status()).toBe("outside-scope: /etc/passwd is outside fs.scope");
		expect(r.writes).toHaveLength(1);
	} finally {
		r.restore();
	}
});

test("an absent dialog plugin draws its refusal verbatim", async () => {
	const r = rig();
	try {
		r.bar.toggle();
		await flush();
		globalThis.window.crust.invoke = async (ns, cmd, args) => {
			r.calls.push([ns, cmd, args]);
			if (ns === "dialog") throw new Error("unknown-plugin: dialog");
			if (ns === "logging") return { records: structuredClone(lines) };
			throw new Error(`unexpected invoke ${ns}:${cmd}`);
		};
		r.save();
		await flush();
		expect(r.status()).toBe("unknown-plugin: dialog");
		expect(r.writes).toHaveLength(0);
	} finally {
		r.restore();
	}
});
