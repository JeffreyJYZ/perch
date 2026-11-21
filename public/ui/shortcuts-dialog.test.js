// The sheet lists the real catalog, shows the chords actually bound, and leaves
// Esc and focus return to the native dialog. No key handler is installed here.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { BINDABLE, DEFAULT_CHORDS } from "./keymap-catalog.js";
import { DIALOG_ID, mountShortcuts } from "./shortcuts-dialog.js";

function rig({ chords } = {}) {
	const previous = globalThis.document;
	let doc;
	const create = (tag) => {
		const node = make(tag);
		node.focus = (options) => {
			doc.activeElement = node;
			node.focusedWith = options;
		};
		if (tag === "dialog") {
			node.open = false;
			node.methods = [];
			node.showModal = () => { node.methods.push("showModal"); node.open = true; };
			node.close = () => { node.methods.push("close"); node.open = false; node.fire("close"); };
		}
		return node;
	};
	doc = { head: make("head"), body: make("body"), activeElement: null, createElement: create };
	globalThis.document = doc;
	const listeners = new Set();
	const ctx = {
		state: {
			data: chords ? { settings: { keybinds: { chords } } } : {},
			get(key) { return this.data[key]; },
		},
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
		emit() { for (const fn of Array.from(listeners)) fn({}); },
	};
	const sheet = mountShortcuts(ctx);
	doc.body.appendChild(sheet.dialog);
	return {
		doc, ctx, sheet,
		labels: () => all(sheet.body, "shortcuts-action").map(textOf),
		chordsShown: () => all(sheet.body, "shortcuts-chord").map(textOf),
		restore() { globalThis.document = previous; },
	};
}

const chordFor = (r, action) => r.chordsShown()[r.labels().indexOf(action)];

test("every bindable action appears with the chord from the catalog", () => {
	const r = rig();
	try {
		expect(r.sheet.dialog.tagName).toBe("dialog");
		expect(r.sheet.dialog.id).toBe(DIALOG_ID);
		expect(r.labels().sort()).toEqual([...BINDABLE].sort());
		expect(chordFor(r, "search")).toBe(DEFAULT_CHORDS.search);
		expect(chordFor(r, "shortcuts")).toBe("shift+?");
		expect(all(r.sheet.body, "shortcuts-group").map((g) => find(g, "shortcuts-group-title").textContent)).toEqual([
			"General", "Sessions", "Tabs", "Navigation", "Panes", "View",
		]);
		expect(r.doc.head.children.map((link) => link.href)).toContain("/ui/shortcuts-dialog.css");
	} finally { r.restore(); }
});

test("a saved chord is shown as bound and an unbound action says unbound", () => {
	const r = rig({ chords: { search: "mod+y", palette: "" } });
	try {
		expect(chordFor(r, "search")).toBe("mod+y");
		expect(chordFor(r, "palette")).toBe("unbound");
		expect(textOf(r.sheet.body)).not.toContain("mod+f");
		r.ctx.state.data.settings.keybinds.chords = { shortcuts: "mod+?" };
		r.ctx.emit();
		expect(chordFor(r, "shortcuts")).toBe("mod+?");
	} finally { r.restore(); }
});

test("the filter narrows rows and drops groups with no match", () => {
	const r = rig();
	try {
		r.sheet.filter.value = "unread";
		r.sheet.filter.fire("input");
		expect(r.labels()).toEqual(["nextUnread", "previousUnread"]);
		expect(all(r.sheet.body, "shortcuts-group")).toHaveLength(1);
		r.sheet.filter.value = "no-such-action";
		r.sheet.filter.fire("input");
		expect(r.labels()).toEqual([]);
	} finally { r.restore(); }
});

test("open is showModal with focus on the title; close is the dialog's own", () => {
	const r = rig();
	try {
		r.sheet.dialog.scrollTop = 120;
		r.sheet.open();
		expect(r.sheet.dialog.open).toBe(true);
		expect(r.sheet.dialog.methods).toContain("showModal");
		expect(find(r.sheet.dialog, "eyebrow").focusedWith).toEqual({ preventScroll: true });
		expect(r.doc.activeElement).toBe(find(r.sheet.dialog, "eyebrow"));
		expect(r.sheet.dialog.scrollTop).toBe(0);
		expect(r.sheet.dialog.listeners.keydown).toBeUndefined(); // Esc belongs to the platform
		r.sheet.filter.value = "search";
		r.sheet.close();
		expect(r.sheet.dialog.open).toBe(false);
		expect(r.sheet.filter.value).toBe("");
	} finally { r.restore(); }
});
