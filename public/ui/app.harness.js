// Shared page-level harness: boot the real module into a small DOM with a fake bridge.
// No app launch, no cursor, no network. One home so the wiring and quiet-path tests
// cannot drift apart.

import { make } from "./test-dom.js";

export const HOST_IDS = [
	"app",
	"sidebar",
	"transcript",
	"onboarding-host",
	"settings",
	"settings-open",
	"settings-close",
	"approval-host",
	"refusal-host",
	"composer",
	"jobs-host",
	"schedule-host",
	"banner",
	"stream-line",
	"turn-state",
	"session-title",
	"session-meta",
	"palette-host",
	"model-host",
];

export const LIST_REFUSAL = "gate shut";
export const UI_REFUSAL = "ui.state shut";

export function harness({ failLists = false, sessions = [], uiState, failUiState = false } = {}) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const savedInterval = globalThis.setInterval;
	const savedClearInterval = globalThis.clearInterval;
	// Panel refresh timers outlive boot(). Capture the callbacks so a test can tick them
	// without waiting 1.5 s or leaving a live timer behind.
	const timers = [];
	globalThis.setInterval = (fn) => {
		timers.push(fn);
		return timers.length;
	};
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
		visibilityState: "visible",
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
			// The page's app command is the two-argument form: `invoke(name, args)`. The client turns
			// that into wire `app.invoke` with `{ name, args }`; the bridge has no `app.<name>`
			// command, so a page that regresses to `invoke("app", name, args)` gets the bridge's own
			// `unknown-command` here too, instead of passing a suite the app would fail.
			invoke: async (name, command, args) => {
				if (typeof command === "string") {
					calls.push(["app", command, args]);
					throw new Error(`app.${command}`);
				}
				args = command ?? {};
				calls.push(["app.invoke", name, args]);
				if (failLists && (name === "jobs" || name === "schedule") && args?.op === "list") {
					throw new Error(LIST_REFUSAL);
				}
				if (name === "ui.state") {
					if (failUiState) throw new Error(UI_REFUSAL);
					return typeof uiState === "function"
						? uiState()
						: { theme: "dark", pending: [] };
				}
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
				if (name === "model.list") return [];
				if (name === "session.list") return sessions;
				return undefined;
			},
		},
	};
	return {
		nodes,
		calls,
		timers,
		document: globalThis.document,
		documentElement,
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
