// Review defects a7af9f7: the boot label had a different owner than the command
// it dispatched, and the done strike sat on a grid item that fills its column.
// Both are checked through rendered nodes plus the stylesheet that decorates them.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./onboarding.js";
import { welcome, stepList } from "./home-empty.js";
import { all, find, textOf } from "./test-dom.js";

const SET = { keyStored: true, baseUrl: "https://openrouter.ai/api/v1", model: "baidu/ernie-5.5-flash-preview:free" };

let savedDocument;
let CSS;
beforeAll(async () => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
	CSS = await Bun.file(new URL("./home-empty.css", import.meta.url)).text();
});
afterAll(() => {
	globalThis.document = savedDocument;
});

const rules = () =>
	[...CSS.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
		([, selector, body]) => ({ selector: selector.trim(), body }),
	);
const rule = (selector) => {
	const hit = rules().find((entry) => entry.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
};
const strikeRules = () =>
	rules().filter(({ body }) => /(?:^|;)\s*text-decoration(?:-line)?:\s*line-through\b/.test(body));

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

test("a done step decorates the inline text holder, never the grid item", () => {
	const strikes = strikeRules();
	expect(strikes).toHaveLength(1);
	const target = strikes[0].selector.split(/\s+/).pop();
	expect(strikes[0].selector).toContain(".is-done");
	expect(target).toBe(".home-empty-line");

	const done = all(stepList({ project: "/repo/perch", settings: SET }), "home-empty-step")[0];
	expect(done.className).toContain("is-done");
	const decorated = find(done, target.slice(1));
	expect(decorated).not.toBeNull();
	expect(decorated.tagName).toBe("span");
	expect(decorated.children).toHaveLength(0);
	expect(decorated.textContent).toBe("perch");
	// The inline node is the whole text run and nothing else; its parent is the
	// blockified grid child that stretches to the column edge.
	expect(decorated.parent.className).toBe("home-empty-text");
	expect(textOf(decorated.parent)).toBe("perch");
	expect(decorated.parent.parent.className).toBe("home-empty-body");
	expect(rule(".home-empty-body")).toContain("display: grid");
	expect(rule(".home-empty-step")).toContain("display: grid");

	// Shrink-to-fit: an inline box takes its text's width; no rule may stretch it.
	expect(rule(".home-empty-line")).toContain("display: inline");
	for (const selector of [".home-empty-line", ".home-empty-text"]) {
		expect(rule(selector)).not.toMatch(
			/(?:^|;)\s*(?:inline-size|width|block-size|height|flex-grow|justify-self):/,
		);
	}
});

test("the row and its block wrapper carry no strike of their own", () => {
	for (const { selector, body } of strikeRules()) {
		const target = selector.split(/\s+/).pop();
		expect([".home-empty-line", ".home-empty-step", ".home-empty-text"]).toContain(target);
		expect(target).toBe(".home-empty-line");
	}
	const done = all(stepList({ project: "/repo/perch", settings: SET }), "home-empty-step")[0];
	const wrapper = find(done, "home-empty-text");
	expect([done.style.textDecoration, wrapper.style.textDecoration]).toEqual([
		undefined,
		undefined,
	]);
	expect(done.getAttribute("aria-label")).toContain("done");
});

test("an incomplete step carries no decoration", () => {
	const step = all(stepList({ settings: { keyStored: true, model: "" } }), "home-empty-step")[1];
	expect(step.className).not.toContain("is-done");
	expect(step.getAttribute("data-done")).toBeUndefined();
	const line = find(step, "home-empty-line");
	expect(line.textContent).toBe("No model selected");
	expect(line.style.textDecoration).toBeUndefined();
	// The only strike rule is gated on .is-done, which this row does not carry.
	expect(strikeRules()[0].selector).toContain(".is-done");
});
