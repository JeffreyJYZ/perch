// The window branch of the ui-state tick. No app launch, no DOM events, no network: a stubbed
// crust bridge and a captured warn line prove the page owns the plugin call and its refusal.
import { expect, test } from "bun:test";
import { mountStateTick } from "./state-tick.js";

function rig({
	pending = [],
	refuseMethod = null,
	refuseLabel = false,
	label = "main",
	fullscreen = false,
} = {}) {
	const savedDocument = globalThis.document;
	const calls = [];
	const warns = [];
	const notes = [];
	const commands = [];
	globalThis.document = {
		visibilityState: "visible",
		documentElement: { style: { setProperty() {} } },
	};
	const crust = {
		invoke: async (ns, cmd, args) => {
			calls.push([ns, cmd, args]);
			if (ns !== "window") return undefined;
			if (cmd === "label") {
				if (refuseLabel) throw new Error("forbidden");
				return { ok: true, label };
			}
			if (cmd === "isFullscreen") return { ok: true, fullscreen };
			if (cmd === refuseMethod) throw new Error("forbidden");
			return undefined;
		},
	};
	const ctx = {
		command: (action, args) => commands.push([action, args]),
		state: {
			get: () => [],
			set: (key, value) => {
				if (key === "items") notes.push(value);
			},
			patch() {},
		},
	};
	let answer = { theme: "dark", fontSize: 12, pending };
	const tick = mountStateTick({
		ctx,
		invoke: async () => answer,
		applyTheme: () => {},
		interval: () => null,
		crust,
		warn: (line) => warns.push(line),
	});
	return {
		calls, warns, notes, commands,
		// dispatch fires the window branch without awaiting it; flush before asserting.
		tick: async () => {
			await tick.tick();
			await Bun.sleep(0);
		},
		restore: () => (globalThis.document = savedDocument),
	};
}

const op = (id, name) => ({ id, action: "window", args: { op: name } });

test("a window row resolves its label once and calls the matching plugin method", async () => {
	const r = rig({ pending: [op("a1", "minimize")] });
	try {
		await r.tick();
		expect(r.calls).toEqual([
			["window", "label", undefined],
			["window", "minimize", { label: "main" }],
		]);
		expect(r.commands).toEqual([]);
	} finally {
		r.restore();
	}
});

test("two window rows in one tick run both once and ask for the label once", async () => {
	const r = rig({ pending: [op("a1", "minimize"), op("a2", "maximize")] });
	try {
		await r.tick();
		expect(r.calls).toEqual([
			["window", "label", undefined],
			["window", "minimize", { label: "main" }],
			["window", "maximize", { label: "main" }],
		]);
		await r.tick(); // the same ids are seen; no plugin call repeats
		expect(r.calls).toHaveLength(3);
	} finally {
		r.restore();
	}
});

test("a refused window method draws one console line and no transcript note", async () => {
	const r = rig({ pending: [op("a1", "close")], refuseMethod: "close" });
	try {
		await r.tick();
		expect(r.warns).toEqual(["window close refused: forbidden"]);
		expect(r.notes).toEqual([]);
		expect(r.calls.map(([ns, cmd]) => `${ns}:${cmd}`)).toEqual([
			"window:label",
			"window:close",
		]);
	} finally {
		r.restore();
	}
});

test("a refused label draws one line and calls no window method", async () => {
	const r = rig({ pending: [op("a1", "minimize")], refuseLabel: true });
	try {
		await r.tick();
		expect(r.warns).toEqual(["window label refused: forbidden"]);
		expect(r.calls.map(([ns, cmd]) => `${ns}:${cmd}`)).toEqual(["window:label"]);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
});

test("non-window actions still route through ctx.command", async () => {
	const r = rig({ pending: [{ id: "a1", action: "settings.open", args: { section: "about" } }] });
	try {
		await r.tick();
		expect(r.commands).toEqual([["settings.open", { section: "about" }]]);
		expect(r.calls).toEqual([]);
	} finally {
		r.restore();
	}
});

test("fullscreen asks isFullscreen then sets the inverse with its own label", async () => {
	const r = rig({ pending: [op("a1", "fullscreen")], fullscreen: false });
	try {
		await r.tick();
		expect(r.calls).toEqual([
			["window", "label", undefined],
			["window", "isFullscreen", { label: "main" }],
			["window", "setFullscreen", { label: "main", value: true }],
		]);
	} finally {
		r.restore();
	}
});

test("fullscreen sets false when the window is already fullscreen", async () => {
	const r = rig({ pending: [op("a1", "fullscreen")], fullscreen: true });
	try {
		await r.tick();
		expect(r.calls.at(-1)).toEqual(["window", "setFullscreen", { label: "main", value: false }]);
	} finally {
		r.restore();
	}
});

test("a refused fullscreen method draws one console line and no transcript note", async () => {
	const r = rig({ pending: [op("a1", "fullscreen")], refuseMethod: "setFullscreen" });
	try {
		await r.tick();
		expect(r.warns).toEqual(["window fullscreen refused: forbidden"]);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
});
