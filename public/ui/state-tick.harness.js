// Shared rig for the ui-state tick tests. A stubbed crust bridge, a recording mailbox context and
// the lines it drew: no DOM library, no real window, no real file, no network.

import { mountStateTick } from "./state-tick.js";

export function rig({
	pending = [],
	refuseMethod = null,
	refuseLabel = false,
	label = "main",
	fullscreen = false,
	png = "iVBORw0KGgo=",
	captureError = null,
	writeError = null,
	logRefusal = null,
	turn = "idle",
} = {}) {
	let currentTurn = turn;
	const savedDocument = globalThis.document;
	const calls = [];
	const warns = [];
	const notes = [];
	const commands = [];
	const logged = [];
	globalThis.document = {
		visibilityState: "visible",
		documentElement: { style: { setProperty() {} } },
	};
	const crust = {
		invoke: async (ns, cmd, args) => {
			calls.push([ns, cmd, args]);
			if (ns === "logging") {
				if (logRefusal) throw new Error(logRefusal);
				// `logging.write` is the host-readable sink: the test reads it back here.
				logged.push([args?.level, args?.message]);
				return { written: true };
			}
			if (ns === "fs") {
				if (writeError) throw new Error(writeError);
				return { ok: true };
			}
			if (ns !== "window") return undefined;
			if (cmd === "label") {
				if (refuseLabel) throw new Error("forbidden");
				return { ok: true, label };
			}
			if (cmd === "isFullscreen") return { ok: true, fullscreen };
			if (cmd === "capture") {
				if (captureError) throw new Error(captureError);
				return png === null ? { ok: true } : { ok: true, png };
			}
			if (cmd === refuseMethod) throw new Error("forbidden");
			return undefined;
		},
	};
	const ctx = {
		command: (action, args) => commands.push([action, args]),
		state: {
			get: (key) => (key === "turn" ? currentTurn : []),
			set: (key, value) => {
				if (key === "items") notes.push(value);
				if (key === "turn") currentTurn = value;
			},
			patch() {},
		},
	};
	const answer = { theme: "dark", fontSize: 12, pending };
	const tick = mountStateTick({
		ctx,
		invoke: async () => answer,
		applyTheme: () => {},
		interval: () => null,
		crust,
		warn: (line) => warns.push(line),
	});
	return {
		calls, warns, notes, commands, logged,
		setTurn: (value) => (currentTurn = value),
		// dispatch fires an action branch without awaiting it; flush before asserting.
		tick: async () => {
			await tick.tick();
			await Bun.sleep(0);
		},
		restore: () => (globalThis.document = savedDocument),
	};
}
