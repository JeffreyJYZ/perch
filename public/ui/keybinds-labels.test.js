// The Keyboard shortcuts list reads an action as words and shows it as a
// transparent hairline band inside the section card. Text and stylesheet only;
// the row behaviour (record, unbind, reset) stays in keybinds-pane.test.js.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { BINDABLE, actionLabel } from "./keymap.js";
import { mount } from "./keybinds-pane.js";
import { make } from "./test-dom.js";

const KEYS = readFileSync(new URL("./keys.css", import.meta.url), "utf8");

function cssBlock(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at, `${selector} rule`).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function harness() {
	const previous = globalThis.document;
	globalThis.document = { activeElement: null, createElement: make };
	const ctx = { state: { settings: null }, command() {}, subscribe() {} };
	const pane = mount(ctx);
	return {
		pane,
		restore() {
			globalThis.document = previous;
		},
	};
}

test("a multi-word action shows humanised words, not its camelCase id", () => {
	const h = harness();
	try {
		expect(actionLabel("newSession")).toBe("New session");
		for (const action of ["newSession", "nextSession", "previousSession"]) {
			const label = h.pane.controls[action].input.parent.children[0];
			expect(label.textContent, `${action} label`).toBe(actionLabel(action));
			expect(label.textContent).toContain(" ");
		}
		const first = h.pane.controls.newSession.input.parent.children[0];
		expect(first.textContent).not.toBe("NEWSESSION"); // before any CSS transform
	} finally {
		h.restore();
	}
});

test("every keymap action label is spaced words, driven by the real BINDABLE", () => {
	for (const action of BINDABLE) {
		const label = actionLabel(action);
		expect(label, `${action} reads as one glued word`).toMatch(/^[A-Z][a-z0-9]*( [a-z0-9]+)*$/);
		// The rule only adds spaces: no letter may be dropped or rewritten.
		expect(label.toLowerCase().replace(/ /g, ""), `${action} label lost letters`).toBe(
			action.toLowerCase(),
		);
	}
});

test("the aria-labels carry the same humanised words as the row", () => {
	const h = harness();
	try {
		const { input, record, unbind } = h.pane.controls.newSession;
		expect(input.attributes["aria-label"]).toBe("Keybind for New session");
		expect(record.attributes["aria-label"]).toBe("Record New session");
		expect(unbind.attributes["aria-label"]).toBe("Unbind New session");
	} finally {
		h.restore();
	}
});

test("a shortcut row draws no fill of its own; hairlines divide it inside the card", () => {
	const row = cssBlock(KEYS, ".keybinds .keybind-row");
	expect(row).toContain("background: var(--p-none)");
	expect(row).not.toContain("--bg-layer");
	expect(row).not.toContain("--bg-deep");
	expect(row).toContain("border: 0");
	expect(row).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
	expect(row).toContain("border-radius: 0");
	expect(cssBlock(KEYS, ".keybind-row:last-of-type")).toContain("border-bottom: 0");
});

test("the row is one line: label column, field, Record, Unbind", () => {
	const row = cssBlock(KEYS, ".keybinds .keybind-row");
	expect(row).toContain("grid-template-areas: \"label input record unbind\"");
	expect(row).toContain("minmax(0, 12rem) minmax(0, 1fr) auto auto");
	expect(row, "no two-line template survives").not.toContain("label label label");
	// The pane sheet's flex line is overridden, or the template would be inert.
	const scoped = cssBlock(KEYS, "#settings .settings .keybinds .keybind-row");
	expect(scoped).toContain("display: grid");
	expect(scoped).toContain("grid-template-areas: \"label input record unbind\"");
});

test("every humanised label fits the 12rem column, driven by the real BINDABLE", () => {
	const LABEL_COLUMN_PX = 12 * 16; // 12rem at the 16px root
	const LABEL_SIZE_PX = 12; // .keybind-row > .field-label
	const MONO_ADVANCE_EM = 0.6; // SF Mono, the family the label inherits
	const LABEL_TRACKING_EM = 0.1; // the pane's uppercase micro-label tracking
	const perChar = LABEL_SIZE_PX * (MONO_ADVANCE_EM + LABEL_TRACKING_EM);
	for (const action of BINDABLE) {
		const label = actionLabel(action).toUpperCase(); // CSS paints it uppercase
		expect(label.length * perChar, `${label} wider than the label column`).toBeLessThan(
			LABEL_COLUMN_PX,
		);
	}
});
