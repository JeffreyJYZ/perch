// Onboarding is a view of real state: stored key and session list. No flag, no storage.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount } from "./onboarding.js";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

function harness({ sessions = [], keyStored = false } = {}) {
	const root = make("div");
	const listeners = new Set();
	const commands = [];
	const state = {
		get(key) {
			if (key === "sessions") return sessions;
			if (key === "settings") return { keyStored };
			return undefined;
		},
	};
	const ctx = {
		state,
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		command: (name) => commands.push(name),
	};
	const view = mount(root, ctx);
	return {
		root,
		commands,
		view,
		setSessions(value) {
			sessions = value;
			for (const fn of [...listeners]) fn(["sessions"]);
		},
		setKey(value) {
			keyStored = value;
			for (const fn of [...listeners]) fn(["settings"]);
		},
	};
}

test("no key: three steps and a button that opens settings", () => {
	const h = harness();
	const panel = find(h.root, "onboarding");
	expect(panel).not.toBeNull();
	expect(textOf(find(panel, "onboarding-title"))).toBe("Welcome to perch.");
	expect(all(panel, "onboarding-step").map(textOf)).toEqual([
		"01Add a provider key in settings.",
		"02Choose a folder for a new session.",
		"03Send a prompt to begin.",
	]);
	const button = find(panel, "onboarding-action");
	expect(button.textContent).toBe("Open settings");
	button.click();
	expect(h.commands).toEqual(["settings.open"]);
});

test("a key but no sessions: one row and the button starts a session", () => {
	const h = harness({ keyStored: true });
	const panel = find(h.root, "onboarding");
	expect(all(panel, "onboarding-step").map(textOf)).toEqual([
		"01Choose New session and pick a folder to begin.",
	]);
	const button = find(panel, "onboarding-action");
	expect(button.textContent).toBe("New session");
	button.click();
	expect(h.commands).toEqual(["session.new"]);
});

test("sessions present: no panel, and it does not come back later", () => {
	const h = harness({ sessions: [{ id: "s1" }] });
	expect(find(h.root, "onboarding")).toBeNull();
	h.setSessions([]);
	expect(find(h.root, "onboarding")).not.toBeNull();
	h.setSessions([{ id: "s1" }]);
	expect(find(h.root, "onboarding")).toBeNull();
	h.view.render();
	expect(find(h.root, "onboarding")).toBeNull();
});

test("saving a key replaces the three steps without a dismiss flag", () => {
	const h = harness();
	expect(all(h.root, "onboarding-step")).toHaveLength(3);
	h.setKey(true);
	expect(all(h.root, "onboarding-step")).toHaveLength(1);
	expect(find(h.root, "onboarding-action").textContent).toBe("New session");
	h.setKey(false);
	expect(all(h.root, "onboarding-step")).toHaveLength(3);
});
