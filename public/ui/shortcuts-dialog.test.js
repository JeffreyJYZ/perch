// The sheet lists the real catalog, shows the chords actually bound, and leaves
// Esc and focus return to the native dialog. No key handler is installed here.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { BINDABLE } from "./keymap-catalog.js";
import { DIALOG_ID, humanLabel, mountShortcuts } from "./shortcuts-dialog.js";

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

const chordFor = (r, action) => r.chordsShown()[r.labels().indexOf(humanLabel(action))];

test("action ids become human labels, including an unmapped camelCase id", () => {
	expect(humanLabel("focusInput")).toBe("Focus input");
	expect(humanLabel("cycleMode")).toBe("Cycle build/plan");
	expect(humanLabel("newSession")).toBe("New session");
	expect(humanLabel("previousUnread")).toBe("Previous unread");
	expect(humanLabel("someBrandNewAction")).toBe("Some brand new action");
	expect(humanLabel("someBrandNewAction")).not.toBe("someBrandNewAction");
});

test("every bindable action appears with the chord from the catalog", () => {
	const r = rig();
	try {
		expect(r.sheet.dialog.tagName).toBe("dialog");
		expect(r.sheet.dialog.id).toBe(DIALOG_ID);
		expect(r.labels().sort()).toEqual(BINDABLE.map(humanLabel).sort());
		expect(r.labels()).not.toContain("focusInput");
		expect(chordFor(r, "search")).toBe("⌘F");
		expect(chordFor(r, "toggleReview")).toBe("⇧⌘R");
		expect(chordFor(r, "shortcuts")).toBe("⇧?");
		expect(textOf(r.sheet.body)).not.toContain("mod+");
		expect(all(r.sheet.body, "shortcuts-group").map((g) => find(g, "shortcuts-group-title").textContent)).toEqual([
			"General", "Sessions", "Tabs", "Navigation", "Panes", "View",
		]);
		expect(r.doc.head.children.map((link) => link.href)).toContain("/ui/shortcuts-dialog.css");
	} finally { r.restore(); }
});

test("a saved chord is shown as bound and an unbound action says unbound", () => {
	const r = rig({ chords: { search: "mod+y", palette: "" } });
	try {
		expect(chordFor(r, "search")).toBe("⌘Y");
		expect(chordFor(r, "palette")).toBe("unbound");
		expect(textOf(r.sheet.body)).not.toContain("mod+f");
		r.ctx.state.data.settings.keybinds.chords = { shortcuts: "mod+?" };
		r.ctx.emit();
		expect(chordFor(r, "shortcuts")).toBe("⌘?");
	} finally { r.restore(); }
});

test("an unbound action is its own state, not another value", () => {
	const r = rig({ chords: { palette: "" } });
	try {
		const chord = find(r.sheet.body, "is-unbound");
		expect(textOf(chord)).toBe("unbound");
	} finally { r.restore(); }
});

test("the sheet fades only while its body overflows", () => {
	const r = rig();
	try {
		r.sheet.body.scrollHeight = 900;
		r.sheet.body.clientHeight = 400;
		r.sheet.draw();
		expect(r.sheet.body.classList.contains("shortcuts-scrolls")).toBe(true);
		r.sheet.body.scrollHeight = 300;
		r.sheet.draw();
		expect(r.sheet.body.classList.contains("shortcuts-scrolls")).toBe(false);
	} finally { r.restore(); }
});

test("the filter narrows rows and drops groups with no match", () => {
	const r = rig();
	try {
		r.sheet.filter.value = "unread";
		r.sheet.filter.fire("input");
		expect(r.labels()).toEqual(["Next unread", "Previous unread"]);
		expect(all(r.sheet.body, "shortcuts-group")).toHaveLength(1);
		r.sheet.filter.value = "no-such-action";
		r.sheet.filter.fire("input");
		expect(r.labels()).toEqual([]);
	} finally { r.restore(); }
});

test("open focuses the filter with preventScroll, never the heading; close is the dialog's own", () => {
	const r = rig();
	try {
		r.sheet.dialog.scrollTop = 120;
		r.sheet.open();
		const heading = find(r.sheet.dialog, "eyebrow");
		const filter = find(r.sheet.dialog, "shortcuts-filter");
		expect(r.sheet.dialog.open).toBe(true);
		expect(r.sheet.dialog.methods).toContain("showModal");
		expect(filter.focusedWith).toEqual({ preventScroll: true });
		expect(r.doc.activeElement).toBe(filter);
		expect(heading.focusedWith).toBeUndefined(); // no focus ring on the heading
		expect(heading.tabIndex).toBeUndefined();
		expect(r.sheet.dialog.scrollTop).toBe(0);
		expect(r.sheet.dialog.listeners.keydown).toBeUndefined(); // Esc belongs to the platform
		r.sheet.filter.value = "search";
		r.sheet.close();
		expect(r.sheet.dialog.open).toBe(false);
		expect(r.sheet.filter.value).toBe("");
	} finally { r.restore(); }
});
