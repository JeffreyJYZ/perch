// The Notifications group is a plain DOM section, tested with the repo's tiny DOM.
import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";

globalThis.document = { createElement: make };
const { mountNotifications } = await import("./settings-notifications.js");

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
