// Both mounts of the no-key callout are one component, one severity, one action.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { SETUP_ACTION, SETUP_CLASS, SETUP_SEVERITY } from "./setup-notice.js";
import { refusalFor, renderRefusal } from "./refusal-notice.js";
import { stepNotice, welcome } from "./home-empty.js";
import { find, make, textOf } from "./test-dom.js";

const KEY = "model.list refused: provider key is not set";
const SETUP_CSS = readFileSync(new URL("./setup-notice.js", import.meta.url), "utf8");
const REFUSAL_CSS = readFileSync(new URL("./chrome-refusal.css", import.meta.url), "utf8");
const HOME_CSS = readFileSync(new URL("./home-setup.css", import.meta.url), "utf8");

function withDoc(run) {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		return run();
	} finally {
		globalThis.document = saved;
	}
}

test("one shared builder, severity and action label drive both call sites", () => {
	withDoc(() => {
		const host = make("div");
		const commands = [];
		const dock = renderRefusal(host, refusalFor(KEY), {
			command: (name) => commands.push(name),
		});
		const view = welcome({ keyStored: false });
		view.steps.children[1].append(stepNotice(refusalFor(KEY)));
		const home = find(view.steps, "home-step-notice");

		expect(dock.classList.contains(SETUP_CLASS)).toBe(true);
		expect(home.classList.contains(SETUP_CLASS)).toBe(true);
		expect(dock.getAttribute("data-severity")).toBe(SETUP_SEVERITY);
		expect(home.getAttribute("data-severity")).toBe(SETUP_SEVERITY);

		const action = find(dock, "notice-action");
		expect(action.textContent).toBe(SETUP_ACTION);
		expect(refusalFor(KEY).action).toBe(SETUP_ACTION);
		expect(view.action.textContent).toBe(SETUP_ACTION);
		action.click();
		expect(commands).toEqual(["settings.open"]);
		expect(textOf(home)).toContain("No API key");
		expect(find(home, "notice-action")).toBeNull(); // the welcome owns the action
	});
});

test("both mounts paint from the shared warning rule, not a danger fill", () => {
	expect(SETUP_SEVERITY).toBe("warning");
	expect(SETUP_CSS).toContain('box.setAttribute("data-severity", SETUP_SEVERITY)');
	expect(REFUSAL_CSS).toContain('.app .setup-notice[data-severity="warning"]');
	expect(HOME_CSS).not.toContain("--p-danger");
	expect(HOME_CSS).toContain(".app .onboarding .home-step-notice-title { color: var(--p-fg-1); }");
});
