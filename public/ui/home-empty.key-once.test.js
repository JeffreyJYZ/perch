// One screen, one home per fact. The header states the configuration, the step
// says what to do next, the refusal notice gives the real reason, and the button
// is the only control that goes to Settings. Counted, not eyeballed, in both the
// unkeyed and the completed state, a stale instruction is the same bug reversed.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { refusalFor } from "./refusal-notice.js";
import { flush, harness } from "./onboarding-harness.js";
import { all, find, textOf } from "./test-dom.js";
import { SETUP_ACTION } from "./setup-notice.js";
import { STEPS } from "./home-empty.js";

const MODEL = "baidu/ernie-5.5-flash-preview:free";
const BASE = "https://openrouter.ai/api/v1";
const NO_KEY = "No API key";
const KEY_REFUSAL = refusalFor("model.list refused: provider key is not set");
const STEP_03 = STEPS.find(([index]) => index === "03");

/** Every button on the surface that would take the reader to Settings. */
function settingsControls(node) {
	const out = [];
	const walk = (item) => {
		if (item.tagName === "button" && /settings/i.test(item.textContent ?? "")) out.push(item);
		for (const kid of item.children ?? []) walk(kid);
	};
	walk(node);
	return out;
}

/** Every place the surface says "no API key", counted by text, not by element. */
function noKeyMentions(node) {
	let text = textOf(node);
	let count = 0;
	for (let at = text.indexOf(NO_KEY); at !== -1; at = text.indexOf(NO_KEY, at + 1)) count++;
	return count;
}

/** Every place the surface tells the reader to add a key. */
function addInstructions(node) {
	const text = textOf(node);
	const out = [];
	for (const pattern of [/add one/i, /paste an? api key/i, /enter an api key/i]) {
		if (pattern.test(text)) out.push(pattern.source);
	}
	if (/open settings to choose one/i.test(text)) out.push("open settings to choose one");
	return out;
}

let savedDocument;
beforeAll(async () => {
	const { make } = await import("./test-dom.js");
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

test("no key: `No API key` renders exactly once, on step 02", async () => {
	const h = harness({ keyStored: false, baseUrl: BASE, notice: KEY_REFUSAL });
	await flush();
	const panel = find(h.root, "onboarding");
	expect(noKeyMentions(panel)).toBe(1);
	const steps = all(panel, "home-empty-step");
	expect(noKeyMentions(steps[1])).toBe(1);
	expect(noKeyMentions(steps[0])).toBe(0);
	expect(noKeyMentions(steps[2])).toBe(0);
	// The header states facts only: no key sentence, no instruction.
	expect(textOf(find(panel, "home-empty-context"))).toBe("openrouter.ai");
});

test("no key: exactly one control goes to Settings", async () => {
	const h = harness({ keyStored: false, baseUrl: BASE, notice: KEY_REFUSAL });
	await flush();
	const panel = find(h.root, "onboarding");
	const controls = settingsControls(panel);
	expect(controls).toHaveLength(1);
	expect(controls[0]).toBe(find(panel, "onboarding-action"));
	expect(controls[0].textContent).toBe(SETUP_ACTION);
	controls[0].click();
	expect(h.commands).toEqual(["settings.open"]);
});

test("no key: the notice carries the backend reason and the step does not repeat it", async () => {
	const h = harness({ keyStored: false, baseUrl: BASE, notice: KEY_REFUSAL });
	await flush();
	const step = all(h.root, "home-empty-step")[1];
	const notice = find(step, "home-step-notice");
	expect(textOf(find(notice, "notice-reason"))).toBe("provider key is not set");
	expect(textOf(find(step, "home-empty-text"))).toBe("No model selected");
});

test("a key with no model: nothing instructs the reader to add a key", async () => {
	const h = harness({ keyStored: true, baseUrl: BASE, model: "", notice: KEY_REFUSAL });
	await flush();
	const panel = find(h.root, "onboarding");
	// A notice from before the key landed is stale: the satisfied screen clears it.
	expect(all(panel, "home-step-notice")).toHaveLength(0);
	expect(noKeyMentions(panel)).toBe(0);
	expect(addInstructions(panel)).toEqual([]);
	expect(textOf(find(panel, "home-empty-context"))).toBe("openrouter.ai");
	expect(find(panel, "onboarding-action").textContent).toBe("New session");
});

test("a key and a model: header states both, step 02 shows the value, no stale copy", async () => {
	const h = harness({ keyStored: true, baseUrl: BASE, model: MODEL });
	await flush();
	const panel = find(h.root, "onboarding");
	const step = all(panel, "home-empty-step")[1];
	expect(textOf(find(panel, "home-empty-context"))).toBe(`openrouter.ai · ${MODEL}`);
	expect(step.className).toContain("is-done");
	expect(noKeyMentions(panel)).toBe(0);
	expect(addInstructions(panel)).toEqual([]);
	expect(settingsControls(panel)).toHaveLength(0);
});

test("step 03 copy is unchanged in both states", () => {
	const expected = ["03", "Send a prompt", "Type below and press Enter"];
	expect(STEP_03).toEqual(expected);
	expect(STEPS[2]).toEqual(expected);
});
