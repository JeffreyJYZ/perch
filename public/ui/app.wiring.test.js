// The page-level seam: boot the real module into a small DOM with a fake bridge,
// then look for the controls a person actually sees. No app launch, no cursor.

import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;
const page = await Bun.file(new URL("../index.html", import.meta.url)).text();

const HOST_IDS = [
	"app",
	"sidebar",
	"transcript",
	"settings",
	"settings-open",
	"settings-close",
	"approval-host",
	"composer",
	"jobs-host",
	"schedule-host",
	"banner",
	"stream-line",
	"turn-state",
	"session-title",
	"session-meta",
];

function harness() {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const savedInterval = globalThis.setInterval;
	const savedClearInterval = globalThis.clearInterval;
	// Panel refresh timers outlive boot(); none are needed to prove a drawn row.
	globalThis.setInterval = () => 0;
	globalThis.clearInterval = () => {};
	const nodes = {};
	for (const id of HOST_IDS) nodes[id] = make("div");
	const head = make("div");
	head.className = "head-text";
	head.append(nodes["session-title"], nodes["session-meta"]);
	nodes["session-meta"].parentNode = head;
	nodes.app.append(head);
	const main = make("main");
	main.append(
		nodes.sidebar,
		nodes.transcript,
		nodes["approval-host"],
		nodes.composer,
		nodes["jobs-host"],
		nodes["schedule-host"],
		nodes.banner,
		nodes["stream-line"],
	);
	nodes.transcript.parentNode = main; // app.js inserts the search bar before the transcript
	const documentElement = make("html");
	documentElement.style = { setProperty() {} };
	globalThis.document = {
		documentElement,
		body: make("body"),
		createElement: make,
		getElementById: (id) => nodes[id] ?? null,
		addEventListener() {},
	};
	Object.defineProperty(globalThis, "navigator", {
		value: { language: "en-US" },
		configurable: true,
		writable: true,
	});
	const calls = [];
	globalThis.window = {
		crust: {
			ready: Promise.resolve(),
			invoke: async (namespace, name, args) => {
				calls.push([namespace, name, args]);
				if (name === "jobs" && args?.op === "list") {
					return {
						ok: true,
						op: "list",
						jobs: [{ id: "job-a", command: "make", startedAt: 1, running: true }],
					};
				}
				if (name === "settings.get") {
					return {
						baseUrl: "https://x.test/v1",
						model: "m",
						theme: "dark",
						keyStored: false,
						mcpServers: [],
						keybinds: { chords: {}, refusals: [] },
					};
				}
				if (name === "schedule" && args?.op === "list") {
					return {
						entries: [
							{
								id: "sched-a",
								session: "a",
								prompt: "check build",
								dueAt: Date.now() + 120_000,
							},
						],
					};
				}
				if (name === "model.list" || name === "session.list") return [];
				return undefined;
			},
		},
	};
	return {
		nodes,
		calls,
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
			globalThis.setInterval = savedInterval;
			globalThis.clearInterval = savedClearInterval;
			if (savedNavigator) Object.defineProperty(globalThis, "navigator", savedNavigator);
			else delete globalThis.navigator;
		},
	};
}

test("the jobs host is mounted and draws a row for one background job", async () => {
	const h = harness();
	try {
		expect(page).toContain('id="jobs-host"'); // the shipped page provides the host
		await boot();
		await Bun.sleep(0);
		const host = h.nodes["jobs-host"];
		expect(find(host, "jobs-panel")).not.toBeNull();
		const row = find(host, "job-row");
		expect(textOf(row)).toContain("make");
		expect(find(host, "job-stop")).not.toBeNull();
		expect(h.calls.some(([ns, name, args]) => ns === "app" && name === "jobs" && args?.op === "list")).toBe(
			true,
		);
	} finally {
		h.restore();
	}
});

test("the schedule host is mounted and draws a due row from the schedule command", async () => {
	const h = harness();
	try {
		expect(page).toContain('id="schedule-host"');
		await boot();
		await Bun.sleep(0);
		const host = h.nodes["schedule-host"];
		expect(find(host, "schedule-panel")).not.toBeNull();
		const row = find(host, "schedule-row");
		expect(textOf(row)).toContain("check build");
		expect(textOf(row)).toContain("in 2m");
		expect(
			h.calls.some(([ns, name, args]) => ns === "app" && name === "schedule" && args?.op === "list"),
		).toBe(true);
	} finally {
		h.restore();
	}
});

test("session controls live in the header, never above New session in the rail", async () => {
	const h = harness();
	try {
		await boot();
		await Bun.sleep(0);
		const sidebar = h.nodes.sidebar;
		expect(sidebar.children[0]?.className).toContain("sidebar-tools");
		expect(textOf(sidebar.children[0])).toContain("New session");
		expect(find(sidebar, "session-menu")).toBeNull();
		expect(find(sidebar, "session-export")).toBeNull();
		const menu = find(h.nodes["session-meta"].parent, "session-menu");
		expect(menu).not.toBeNull();
		expect(find(menu, "session-export")).not.toBeNull();
		expect(find(menu, "session-stats")).not.toBeNull();
		expect(find(menu, "session-move")).not.toBeNull();
	} finally {
		h.restore();
	}
});
