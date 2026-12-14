// The Notifications group is a plain DOM section, tested with the repo's tiny DOM.
import { expect, test, afterEach, beforeEach } from "bun:test";
import { readFileSync } from "node:fs";
import { make, textOf } from "./test-dom.js";

const { mountNotifications } = await import("./settings-notifications.js");

let previous;
beforeEach(() => {
	previous = globalThis.document;
	globalThis.document = { createElement: make };
});
afterEach(() => {
	globalThis.document = previous;
});

function field() {
	const section = mountNotifications();
	const [doneRow, failRow, askRow] = section.element.children.slice(1);
	return {
		section,
		done: doneRow.children[1],
		fail: failRow.children[1],
		ask: askRow.children[1],
		doneLabel: doneRow.children[0],
		failLabel: failRow.children[0],
		askLabel: askRow.children[0],
	};
}

test("the group renders a Notifications heading with three checkboxes", () => {
	const { section, done, fail, ask } = field();
	expect(section.element.id).toBe("section-notifications");
	expect(textOf(section.element)).toContain("Notifications");
	expect(done.type).toBe("checkbox");
	expect(fail.type).toBe("checkbox");
	expect(ask.type).toBe("checkbox");
	expect(textOf(section.element)).toContain("Sound on turn end");
	expect(textOf(section.element)).toContain("Sound on failure");
	expect(textOf(section.element)).toContain("Sound on approval");
});

test("defaults are done off and failure and approval on", () => {
	const { section, done, fail, ask } = field();
	section.render({});
	expect(done.checked).toBe(false);
	expect(fail.checked).toBe(true);
	expect(ask.checked).toBe(true);
	expect(section.read()).toEqual({ soundOnDone: false, soundOnFail: true, soundOnAsk: true });
});

test("saved values render and a save round trip reads all three booleans", () => {
	const { section, done, fail, ask } = field();
	section.render({ soundOnDone: true, soundOnFail: false, soundOnAsk: false });
	expect(done.checked).toBe(true);
	expect(fail.checked).toBe(false);
	expect(ask.checked).toBe(false);
	expect(section.read()).toEqual({ soundOnDone: true, soundOnFail: false, soundOnAsk: false });
});

test("each toggle has a visible label and a described hint", () => {
	const { done, fail, ask, doneLabel, failLabel, askLabel } = field();
	expect(doneLabel.textContent).toBe("Sound on turn end");
	expect(doneLabel.getAttribute("for")).toBe(done.getAttribute("id"));
	expect(failLabel.textContent).toBe("Sound on failure");
	expect(failLabel.getAttribute("for")).toBe(fail.getAttribute("id"));
	expect(askLabel.textContent).toBe("Sound on approval");
	expect(askLabel.getAttribute("for")).toBe(ask.getAttribute("id"));
	expect(done.getAttribute("aria-describedby")).toBe("sound-soundOnDone-hint");
	expect(fail.getAttribute("aria-describedby")).toBe("sound-soundOnFail-hint");
	expect(ask.getAttribute("aria-describedby")).toBe("sound-soundOnAsk-hint");
});

test("the row sheet puts label and hint in the left column and the toggle at the right edge", () => {
	const css = readFileSync(new URL("./settings-notifications.css", import.meta.url), "utf8");
	const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
	const block = (selector) => css.slice(css.indexOf(selector), css.indexOf("}", css.indexOf(selector)));
	const label = block(".field > .field-label");
	const input = block('.field > input[type="checkbox"]');
	const hint = block(".field > .field-hint");
	expect(css).toContain("#settings .settings .settings-notifications > .field {");
	expect(css).toContain("display: grid;");
	expect(css).toContain("grid-template-columns: minmax(0, 1fr) auto;");
	expect(label).toContain("grid-column: 1;");
	expect(label).toContain("grid-row: 1;");
	expect(hint).toContain("grid-column: 1;");
	expect(hint).toContain("grid-row: 2;");
	expect(input).toContain("grid-column: 2;");
	expect(input).toContain("grid-row: 1 / span 2;");
	expect(input).toContain("justify-self: end;");
	// The sheet must load after the pane sheet whose wave107 margin reset it outranks.
	const pane = html.indexOf("/ui/settings-pane.css");
	const mine = html.indexOf("/ui/settings-notifications.css");
	expect(pane).toBeGreaterThanOrEqual(0);
	expect(mine).toBeGreaterThan(pane);
});
