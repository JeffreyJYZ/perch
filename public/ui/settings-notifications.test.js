// The Notifications group is a plain DOM section, tested with the repo's tiny DOM.
import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";

globalThis.document = { createElement: make };
const { mountNotifications } = await import("./settings-notifications.js");

function field() {
	const section = mountNotifications();
	const doneRow = section.element.children[1];
	const failRow = section.element.children[2];
	return {
		section,
		done: doneRow.children[1],
		fail: failRow.children[1],
		doneLabel: doneRow.children[0],
		failLabel: failRow.children[0],
	};
}

test("the group renders a Notifications heading with two checkboxes", () => {
	const { section, done, fail } = field();
	expect(section.element.id).toBe("section-notifications");
	expect(textOf(section.element)).toContain("Notifications");
	expect(done.type).toBe("checkbox");
	expect(fail.type).toBe("checkbox");
	expect(textOf(section.element)).toContain("Sound on turn end");
	expect(textOf(section.element)).toContain("Sound on failure");
});

test("defaults are done off and failure on", () => {
	const { section, done, fail } = field();
	section.render({});
	expect(done.checked).toBe(false);
	expect(fail.checked).toBe(true);
	expect(section.read()).toEqual({ soundOnDone: false, soundOnFail: true });
});

test("saved values render and a save round trip reads both booleans", () => {
	const { section, done, fail } = field();
	section.render({ soundOnDone: true, soundOnFail: false });
	expect(done.checked).toBe(true);
	expect(fail.checked).toBe(false);
	expect(section.read()).toEqual({ soundOnDone: true, soundOnFail: false });
});

test("each toggle has a visible label and a described hint", () => {
	const { done, fail, doneLabel, failLabel } = field();
	expect(doneLabel.textContent).toBe("Sound on turn end");
	expect(doneLabel.getAttribute("for")).toBe(done.getAttribute("id"));
	expect(failLabel.textContent).toBe("Sound on failure");
	expect(failLabel.getAttribute("for")).toBe(fail.getAttribute("id"));
	expect(done.getAttribute("aria-describedby")).toBe("sound-soundOnDone-hint");
	expect(fail.getAttribute("aria-describedby")).toBe("sound-soundOnFail-hint");
});
