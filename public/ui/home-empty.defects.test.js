// Review defect a7af9f7: at boot, settings are null until settings.get resolves.
// The button's label had a different owner than the command it dispatched.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { find } from "./test-dom.js";
import { mount } from "./onboarding.js";
import { welcome } from "./home-empty.js";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

function bootAtNullSettings() {
	const root = make("div");
	const commands = [];
	const ctx = {
		state: {
			get(key) {
				if (key === "settings") return null; // before settings.get resolves
				if (key === "sessions") return [];
				if (key === "activeId") return null;
				if (key === "items") return [];
				return undefined;
			},
		},
		subscribe() {},
		command: (name) => commands.push(name),
		invoke: async () => ({}),
	};
	mount(root, ctx);
	return { button: find(root, "onboarding-action"), commands };
}

test("null settings: the button's label and the command it sends are the same pair", () => {
	const { button, commands } = bootAtNullSettings();
	// One assertion for the pair: a label can no longer disagree with its dispatch.
	expect([button.textContent, button.dataset.command]).toEqual([
		"Open settings",
		"settings.open",
	]);
	button.click();
	expect([button.textContent, commands[0]]).toEqual(["Open settings", "settings.open"]);
	// The pure view makes the same single decision without a mount.
	const view = welcome(null);
	expect([find(view.section, "home-empty-primary").textContent, view.command]).toEqual([
		"Open settings",
		"settings.open",
	]);
});
