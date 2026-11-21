// The four new command cases: two lazily mounted dialogs, two delegations to a
// control another lane mounted. No app launch; a fake <dialog> is enough.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { createCommander } from "./commands.js";

function rig({ notes = null, quick = null } = {}) {
	const previous = globalThis.document;
	const doc = {
		head: make("head"),
		body: make("body"),
		activeElement: null,
		createElement(tag) {
			const node = make(tag);
			if (tag === "dialog") {
				node.open = false;
				node.showModal = () => { node.open = true; };
				node.close = () => { node.open = false; node.fire("close"); };
			}
			return node;
		},
	};
	globalThis.document = doc;
	const listeners = new Set();
	const calls = [];
	const invoke = async (name, args) => { calls.push([name, args]); return { ok: true, days: [] }; };
	const ctx = {
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
		state: null,
		invoke,
	};
	ctx.state = mountState({}, ctx);
	if (notes) ctx.notes = notes;
	if (quick) ctx.fileQuickOpen = quick;
	const command = createCommander({
		ctx,
		invoke,
		note() {},
		controls: { poll: { clear() {}, stop() {}, wake() {}, cursorFor: () => 0 } },
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	return {
		ctx, doc, command, calls,
		restore() { globalThis.document = previous; },
	};
}

test("shortcuts.open mounts one dialog on first use and reuses it", async () => {
	const r = rig();
	try {
		await r.command("shortcuts.open");
		const first = r.ctx.shortcutsDialog;
		expect(first).toBeDefined();
		expect(first.dialog.open).toBe(true);
		expect(r.doc.body.children).toContain(first.dialog);
		await r.command("shortcuts.open");
		expect(r.ctx.shortcutsDialog).toBe(first);
	} finally { r.restore(); }
});

test("digest.open mounts its dialog and asks stats.daily on the bridge", async () => {
	const r = rig();
	try {
		await r.command("digest.open");
		expect(r.ctx.digestDialog.dialog.open).toBe(true);
		await Bun.sleep(0);
		expect(r.calls).toEqual([["stats.daily", {}]]);
		await r.command("digest.open");
		expect(r.calls).toHaveLength(1); // already open: no second read
	} finally { r.restore(); }
});

test("notes.open and quickOpen.open call the controls another lane published", async () => {
	let noteOpens = 0;
	let quickOpens = 0;
	const r = rig({
		notes: { open: () => { noteOpens += 1; } },
		quick: { open: () => { quickOpens += 1; } },
	});
	try {
		await r.command("notes.open");
		await r.command("quickOpen.open");
		expect(noteOpens).toBe(1);
		expect(quickOpens).toBe(1);
	} finally { r.restore(); }
});

test("the delegations are silent no-ops when nothing mounted them", async () => {
	const r = rig();
	try {
		await r.command("notes.open");
		await r.command("quickOpen.open");
		expect(r.calls).toEqual([]);
	} finally { r.restore(); }
});
