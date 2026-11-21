// Help-menu actions. No app launch, no network: a stubbed crust bridge and a captured warn line
// prove the page owns the plugin call, opens the log directory, and keeps refusals off the transcript.
import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { createCommander } from "./commands.js";
import { make } from "./test-dom.js";

const LOG_PATH = "/tmp/perch-data/logs/app.jsonl";

function rig({ logPath = LOG_PATH, refuse = null, aboutFail = false } = {}) {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(listeners)) fn(keys);
		},
		state: null,
	};
	const state = mountState({}, ctx);
	state.set("activeId", "s1");
	const root = make("div");
	mountTranscript(root, ctx);
	const calls = [];
	const pluginCalls = [];
	const warns = [];
	const notes = [];
	const invoke = async (name, args = {}, options = {}) => {
		calls.push({ name, args });
		if (name !== "about.get") return undefined;
		if (aboutFail) {
			options.onFailure?.("about.get refused: offline");
			return undefined;
		}
		return { logPath };
	};
	const crust = {
		invoke: async (ns, cmd, args) => {
			pluginCalls.push({ ns, cmd, args });
			if (cmd === refuse) throw new Error("forbidden");
			return undefined;
		},
	};
	const command = createCommander({
		ctx,
		invoke,
		note: (text) => notes.push(text),
		controls: { poll: { clear() {}, stop() {}, wake() {}, cursorFor: () => 0 } },
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
		crust,
		warn: (line) => warns.push(line),
	});
	return { command, root, calls, pluginCalls, warns, notes, restore: () => (globalThis.document = savedDocument) };
}

test("help.docs calls opener.openUrl with the documentation URL and draws nothing", async () => {
	const r = rig();
	try {
		await r.command("help.docs");
		expect(r.pluginCalls).toEqual([
			{ ns: "opener", cmd: "openUrl", args: { url: "https://crust.jyz.land" } },
		]);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
});

test("help.logs opens the log directory, never the app.jsonl file", async () => {
	const r = rig();
	try {
		await r.command("help.logs");
		expect(r.calls).toEqual([{ name: "about.get", args: {} }]);
		// The point of the row: openPath receives /tmp/perch-data/logs, not the log file.
		expect(r.pluginCalls).toEqual([
			{ ns: "opener", cmd: "openPath", args: { path: "/tmp/perch-data/logs" } },
		]);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
});

test("a refused openUrl writes one warn line and no transcript note", async () => {
	const r = rig({ refuse: "openUrl" });
	try {
		await r.command("help.docs");
		expect(r.warns).toEqual(["help.docs refused: forbidden"]);
		expect(r.pluginCalls).toHaveLength(1);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
});

test("a refused openPath writes one warn line and no transcript note", async () => {
	const r = rig({ refuse: "openPath" });
	try {
		await r.command("help.logs");
		expect(r.warns).toEqual(["help.logs refused: forbidden"]);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
});

test("a refused about.get writes one quiet line and opens nothing", async () => {
	const r = rig({ aboutFail: true });
	try {
		await r.command("help.logs");
		expect(r.warns).toEqual(["about.get refused: offline"]);
		expect(r.pluginCalls).toEqual([]);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
});
