import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { createCommander } from "./commands.js";
import { mount as mountPalette } from "./palette.js";

async function harness({ answer = { ok: true, servers: 3 }, fail } = {}) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => { globalThis.document.activeElement = n; };
		return n;
	};
	const prompt = node("textarea");
	globalThis.document = {
		documentElement: node("html"),
		activeElement: null,
		createElement: node,
		getElementById: (id) => (id === "prompt" ? prompt : null),
	};
	const calls = [];
	globalThis.window = {
		crust: {
			async invoke(name) {
				calls.push(name);
				if (fail) throw new Error(fail);
				return answer;
			},
		},
	};
	const listeners = new Set();
	const ctx = {
		subscribe(fn) { listeners.add(fn); },
		emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
		state: null,
	};
	mountState({}, ctx);
	const root = node("div");
	mountTranscript(root, ctx);
	ctx.state.set("activeId", "s1");
	const issued = [];
	const commander = createCommander({
		ctx,
		invoke: async () => undefined,
		note() {},
		controls: { poll: { clear() {}, stop() {}, wake() {} } },
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	ctx.command = (name, payload) => {
		issued.push([name, payload]);
		return commander(name, payload);
	};
	const host = node("div");
	const palette = mountPalette(host, ctx);
	palette.open();
	return {
		palette,
		ctx,
		root,
		calls,
		issued,
		select(label) {
			palette.input.value = label;
			palette.input.fire("input");
			return palette.rows()[0];
		},
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

const notes = (h) => h.ctx.state.get("items").filter((item) => item.kind === "note").map((i) => i.text);

test("the Reload configuration row invokes config.reload and draws the count", async () => {
	const h = await harness();
	try {
		const row = h.select("Reload configuration");
		expect(row).toBeDefined();
		row.fire("click");
		await Bun.sleep(0);
		expect(h.calls).toEqual(["config.reload"]);
		expect(notes(h)).toContain("Configuration reloaded: 3 MCP servers, 0 skills.");
	} finally {
		h.restore();
	}
});

test("a failed reload draws the backend's sentence verbatim", async () => {
	const h = await harness({ fail: "settings.json is unreadable" });
	try {
		h.select("Reload configuration").fire("click");
		await Bun.sleep(0);
		expect(notes(h)).toContain("settings.json is unreadable");
		expect(notes(h).some((line) => line.includes("Configuration reloaded"))).toBe(false);
	} finally {
		h.restore();
	}
});

test("the About row opens settings at the about section", async () => {
	const h = await harness();
	try {
		h.select("About").fire("click");
		await Bun.sleep(0);
		expect(h.issued).toContainEqual(["settings.open", { section: "about" }]);
		expect(h.ctx.state.get("settingsSection")).toBe("about");
	} finally {
		h.restore();
	}
});

test("a Help-menu section parks the key the settings pane scrolls to", async () => {
	const h = await harness();
	try {
		await h.ctx.command("settings.open", { section: "keybinds" });
		expect(h.ctx.state.get("settingsSection")).toBe("keybinds");
	} finally {
		h.restore();
	}
});
