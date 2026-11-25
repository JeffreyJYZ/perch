// Wave 93f — overlay open/close and focus trap, every dialog's empty state,
// single stylesheet insert, dim-only backdrop with a hairline panel.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { DIALOGS, OVERLAY_LINK, createDialog, createOverlay, cycleFocus } from "./overlay.js";
import { make, textOf } from "./test-dom.js";

const CSS = readFileSync(new URL("./overlay.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};
function rig() {
	const previous = globalThis.document;
	const doc = {
		head: make("head"), body: make("body"), activeElement: null,
		createElement(tag) {
			const node = make(tag);
			node.focus = () => { doc.activeElement = node; };
			return node;
		},
	};
	globalThis.document = doc;
	return { doc, restore() { globalThis.document = previous; } };
}

test("the overlay stylesheet is inserted once across two mounts", () => {
	const r = rig();
	try {
		createOverlay(r.doc);
		createOverlay(r.doc);
		const links = r.doc.head.children.filter((node) => node.id === OVERLAY_LINK);
		expect(links).toHaveLength(1);
		expect(links[0].attributes.href).toBe("/ui/overlay.css");
		expect(links[0].attributes.rel).toBe("stylesheet");
	} finally { r.restore(); }
});

test("a live HTMLCollection head still gets one stylesheet", () => {
	const r = rig();
	try {
		r.doc.head.children.some = undefined;
		expect(() => createOverlay(r.doc)).not.toThrow();
		expect(r.doc.head.children.filter((node) => node.id === OVERLAY_LINK)).toHaveLength(1);
	} finally { r.restore(); }
});

test("open focuses the close control; Tab, Escape and backdrop all close out", () => {
	const r = rig();
	try {
		const shell = createOverlay(r.doc, { title: "Palette" });
		expect(shell.root.hidden).toBe(true);
		shell.open();
		expect(shell.root.hidden).toBe(false);
		expect(r.doc.activeElement).toBe(shell.closeButton);
		shell.keydown({ key: "Tab" });
		expect(r.doc.activeElement).toBe(shell.closeButton); // one focusable wraps to itself
		shell.keydown({ key: "Escape" });
		expect(shell.root.hidden).toBe(true);
		shell.open();
		shell.backdrop.click();
		expect(shell.root.hidden).toBe(true);
	} finally { r.restore(); }
});

test("Tab cycles focus through focusables in both directions", () => {
	const a = make("button");
	const b = make("button");
	const c = make("button");
	expect(cycleFocus([a, b, c], a)).toBe(b);
	expect(cycleFocus([a, b, c], c)).toBe(a);
	expect(cycleFocus([a, b, c], a, true)).toBe(c);
	expect(cycleFocus([a, b, c], null)).toBe(a);
	expect(cycleFocus([], a)).toBe(null);
});

test("every dialog frame renders its own empty state and rows replace it", () => {
	const r = rig();
	try {
		for (const [kind, spec] of Object.entries(DIALOGS)) {
			const dialog = createDialog(kind);
			expect(textOf(dialog.empty)).toContain(spec.empty);
			expect(textOf(dialog.empty)).toContain(spec.hint);
			expect(dialog.list.children).toHaveLength(0);
			expect(dialog.empty.hidden).toBe(false);
			dialog.setRows([{ label: "one", meta: "1" }]);
			expect(dialog.empty.hidden).toBe(true);
			expect(dialog.list.children).toHaveLength(1);
			expect(textOf(dialog.list.children[0])).toContain("one");
		}
	} finally { r.restore(); }
});

test("the skin dims without blur, gradient or shadow and keeps a hairline panel", () => {
	expect(CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(CSS).not.toContain("box-shadow");
	expect(CSS).not.toContain("blur");
	expect(CSS).not.toContain("gradient");
	expect(rule(".p-backdrop")).toContain("opacity");
	const panel = rule(".p-panel");
	expect(panel).toContain("var(--p-line)");
	expect(panel).toContain("var(--p-radius)");
	expect(panel).not.toContain("shadow");
});
