// Open-path focus contract: the heading is the initial focus and focusing it
// must not scroll the dialog away from its own heading and Title row.
import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { mountDetails } from "./session-details.js";
import { find, make, textNode } from "./test-dom.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make, createTextNode: textNode };
	try { await fn(); } finally { globalThis.document = prev; }
}

function harness() {
	const ctx = { subscribe() {}, state: null, invoke: async () => ({}) };
	const state = mountState({}, ctx);
	ctx.state = state;
	state.set("activeId", "s1");
	state.set("sessions", [{ id: "s1", title: "fixture", worktree: "/worktree", model: "model-x" }]);
	const root = make("div");
	const button = make("button");
	root.appendChild(button);
	mountDetails(button, ctx, root);
	const dialog = find(root, "session-details-dialog");
	dialog.open = false;
	dialog.scrollTop = 89; // the measured bug: Close sits below the fold at this scroll
	dialog.showModal = () => { dialog.open = true; };
	dialog.close = () => { dialog.open = false; };
	return { root, button, dialog, heading: find(root, "eyebrow") };
}

test("opening focuses the heading with preventScroll and leaves the dialog at the top", async () => {
	await withDoc(async () => {
		const h = harness();
		const focusOptions = [];
		h.heading.focus = (opts) => {
			focusOptions.push(opts);
			// Emulate a browser scrolling a focused element into view without preventScroll.
			if (!opts?.preventScroll) h.dialog.scrollTop = 89;
			h.heading.focused = true;
		};
		h.button.click();
		await tick();
		expect(focusOptions).toEqual([{ preventScroll: true }]);
		expect(h.heading.focused).toBe(true);
		expect(h.dialog.scrollTop).toBe(0);
		expect(h.heading.tabIndex).toBe(-1);
		expect(find(h.root, "session-details-close").autofocus).toBeUndefined();
	});
});
