// The two entry points to the one review pane: View → Review pane parks a page
// action, the palette row sends the same name through the commander, and
// menu-nav.js toggles the self-mounting pane. No app launch, no network.
import { expect, mock, test } from "bun:test";
import { ACTION_NAMES, buildMenu } from "../../src/menu-tree.ts";
import { clear, take } from "../../src/ui-state.ts";
import { createMenuNav } from "./menu-nav.js";
import { ACTIONS as PALETTE_ACTIONS } from "./palette.js";
import { all, find, make, textOf } from "./test-dom.js";

function actionTable() {
	const table = {};
	for (const name of ACTION_NAMES) table[name] = mock(() => {});
	return table;
}

test("View → Review pane parks review.toggle on the ui-state channel", () => {
	clear();
	const view = buildMenu(actionTable()).find((item) => item.id === "view");
	const row = view?.submenu?.find((item) => item.label === "Review pane");
	expect(row).toMatchObject({ label: "Review pane", id: "review.toggle" });
	void row?.onClick?.();
	expect(take().map((item) => item.action)).toEqual(["review.toggle"]);
	// Browser stays the last View row, so the existing browser test keeps its anchor.
	expect(view?.submenu?.at(-1)).toMatchObject({ label: "Browser" });
});

test("the palette carries the same toggle by name", () => {
	const row = PALETTE_ACTIONS.find((action) => action.label === "Review pane");
	expect(row).toMatchObject({ label: "Review pane", command: "review.toggle" });
});

test("menu-nav toggles one self-mounted pane for both entry points", async () => {
	const previous = globalThis.document;
	const doc = { createElement: make, head: make("head"), body: make("body") };
	const main = make("main");
	const transcript = make("div");
	transcript.id = "transcript";
	transcript.className = "transcript";
	const composer = make("div");
	composer.id = "composer";
	main.append(transcript, composer);
	transcript.parentNode = main;
	doc.body.append(main);
	doc.getElementById = (id) => (id === "transcript" ? transcript : null);
	globalThis.document = doc;

	const calls = [];
	const ctx = {
		state: { get: (key) => (key === "activeId" ? "s1" : undefined) },
		subscribe() {
			return () => {};
		},
		invoke: async (name, args) => {
			calls.push({ name, args });
			return { ok: true, files: [{ path: "a.ts", diff: "+new" }] };
		},
	};
	const nav = createMenuNav({ ctx, controls: {}, openSession: () => {} });
	try {
		expect(nav("review.toggle")).toBe(true);
		await Bun.sleep(0);
		expect(calls.filter((call) => call.name === "diff")).toEqual([
			{ name: "diff", args: { id: "s1" } },
		]);
		expect(all(doc.body, "rp-file-path").map(textOf)).toEqual(["a.ts"]);
		// A second toggle from the palette row closes the same pane, no new ask.
		expect(nav("review.toggle")).toBe(true);
		expect(find(doc.body, "review-pane")).toBe(null);
		expect(calls.filter((call) => call.name === "diff")).toHaveLength(1);
	} finally {
		globalThis.document = previous;
	}
});
