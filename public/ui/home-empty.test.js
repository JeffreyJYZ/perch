// The empty home: a context line that comes from real settings, a compact
// three-step block, one primary action, and an honest projects state.

import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	STEPS,
	NO_PROJECTS,
	contextLine,
	contextText,
	emptyProjects,
	hostOf,
} from "./home-empty.js";
import { flush, harness } from "./onboarding-harness.js";
import { all, find, make, textOf } from "./test-dom.js";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

const SETTINGS = {
	baseUrl: "https://openrouter.ai/api/v1",
	model: "baidu/ernie-5.5-flash-preview:free",
	keyStored: true,
};

test("hostOf reads the host and never invents one", () => {
	expect(hostOf(SETTINGS.baseUrl)).toBe("openrouter.ai");
	expect(hostOf("https://openrouter.ai/api/v1/")).toBe("openrouter.ai");
	expect(hostOf("")).toBe("");
	expect(hostOf(null)).toBe("");
});

test("the context line states the real provider host and model", () => {
	expect(contextText(SETTINGS)).toBe(
		`openrouter.ai · ${SETTINGS.model}`,
	);
	expect(textOf(contextLine(SETTINGS))).toBe(
		`openrouter.ai · ${SETTINGS.model}`,
	);
});

test("no key stored is never stated in the header, in either direction", () => {
	// The header states configuration only: key state belongs to the checklist and
	// the reason to the refusal notice. A header that also carried it would either
	// duplicate the notice or go stale once a key landed.
	const keyed = { ...SETTINGS, keyStored: true };
	const unkeyed = { ...SETTINGS, keyStored: false };
	expect(contextText(unkeyed)).toBe(`openrouter.ai · ${SETTINGS.model}`);
	expect(contextText(unkeyed)).toBe(contextText(keyed));
	for (const settings of [keyed, unkeyed]) {
		expect(contextText(settings)).not.toContain("No API key");
		expect(contextText(settings)).not.toContain("Add one");
		expect(contextText(settings)).not.toContain("Settings");
	}
});

test("empty settings omit the context line instead of naming a provider", () => {
	expect(contextText({})).toBe("");
	expect(contextText({ baseUrl: "", model: "" })).toBe("");
	expect(contextLine({})).toBeNull();
});

test("the welcome block omits the line when settings are empty", () => {
	const h = harness();
	expect(find(h.root, "home-empty-context")).toBeNull();
});

test("the welcome block renders the settings context under the heading", () => {
	const h = harness(SETTINGS);
	const contexts = all(h.root, "home-empty-context");
	expect(contexts).toHaveLength(1);
	expect(textOf(contexts[0])).toBe(`openrouter.ai · ${SETTINGS.model}`);
	// It sits right after the heading, not below the actions.
	const section = find(h.root, "home-empty");
	const order = section.children.map((node) => node.className);
	expect(order.indexOf("home-empty-context")).toBe(
		order.indexOf("onboarding-title") + 1,
	);
});

test("step copy is one fact per row in one voice, verbatim", () => {
	expect(STEPS).toEqual([
		["01", "Choose a project", "Set where this session runs"],
		["02", "Pick a model", "No model selected"],
		["03", "Send a prompt", "Type below and press Enter"],
	]);
	// The button is the only control that goes to Settings, so no row names it.
	for (const [, label, copy] of STEPS) {
		expect(copy).toMatch(/^[A-Z]/);
		expect(copy.endsWith(".")).toBe(false);
		expect(label.endsWith(".")).toBe(false);
		expect(copy).not.toMatch(/settings/i);
	}
});

test("three steps are present in order", () => {
	const h = harness();
	expect(all(h.root, "home-empty-heading").map(textOf)).toEqual([
		"Choose a project",
		"Pick a model",
		"Send a prompt",
	]);
	expect(all(h.root, "home-empty-index").map(textOf)).toEqual(["01", "02", "03"]);
});

test("step 02 states its own condition and points at no destination", () => {
	const h = harness();
	const texts = all(h.root, "home-empty-text").map(textOf);
	expect(texts[1]).toBe("No model selected");
	expect(texts[1]).not.toMatch(/settings/i);
	expect(texts[1]).not.toContain("session title");
});

test("one primary action and one quieter text action", () => {
	const h = harness({ keyStored: true });
	expect(find(h.root, "home-empty-primary").textContent).toBe("New session");
	expect(find(h.root, "home-empty-draft").textContent).toBe("Draft a session");
	expect(find(h.root, "home-empty-primary")).not.toBe(
		find(h.root, "home-empty-draft"),
	);
});

test("an empty project list is omitted, never announced inline", async () => {
	const h = harness();
	await flush();
	expect(all(h.root, "home-empty-none")).toHaveLength(0);
	expect(find(h.root, "onboarding-projects")).toBeNull();
	expect(find(h.root, "onboarding-projects-title")).toBeNull();
});

test("projects get their own head only when there are entries", async () => {
	const h = harness({ entries: [{ worktree: "/repo/a" }] });
	await flush();
	expect(find(h.root, "onboarding-projects-title").textContent).toBe("Projects");
	expect(all(h.root, "onboarding-project")).toHaveLength(1);
});

test("a refusal keeps the status line and never claims there are no projects", async () => {
	const h = harness({ keyStored: true, recentRefusal: true });
	await flush();
	expect(all(h.root, "home-empty-none")).toHaveLength(0);
	expect(textOf(find(h.root, "onboarding-line"))).toBe(
		"Recent projects could not be loaded.",
	);
});

test("emptyProjects builds the muted 12px line", () => {
	const line = emptyProjects();
	expect(textOf(line)).toBe(NO_PROJECTS);
	expect(line.className).toContain("home-empty-none");
});

test("the primary action outweighs the draft and no step is a boxed card", async () => {
	const css = await Bun.file(new URL("./home-empty.css", import.meta.url)).text();
	expect(css).toContain("font-size: calc(var(--p-type-ml-size) * var(--scale))");
	expect(css).toContain("font-weight: 600");
	expect(css).toContain("font-size: calc(var(--p-type-sm-size) * var(--scale))");
	expect(css).toContain("font: calc(var(--p-type-xs-size) * var(--scale))/1.5 var(--mono)");
	expect(css).toContain("text-transform: uppercase");
	expect(css).not.toContain(".home-empty-step {\n\tpadding");
});

test("the welcome sits on the transcript's 24px gutter and 760px column", async () => {
	const css = await Bun.file(new URL("./onboarding.css", import.meta.url)).text();
	expect(css).toContain("padding: var(--tr-gutter, 24px)");
	expect(css).toContain("max-width: calc(var(--tr-column, min(48rem, 760px)) + 2 * var(--tr-gutter, 24px))");
	expect(css).toContain("@import url(\"./home-empty.css\")");
});
