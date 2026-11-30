// The rendered welcome through the real mount: one screen cannot both say "pick
// a model" and show the model already chosen. The harness stub is the point —
// settings carry a model, and the checklist must agree with them.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { flush, harness } from "./onboarding-harness.js";

const MODEL = "baidu/ernie-5.5-flash-preview:free";
const SHORT = "ernie 5.5 flash";

let savedDocument;
beforeAll(async () => {
	const { make } = await import("./test-dom.js");
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

test("a stored model makes step 02 agree with the composer, and the action start a session", async () => {
	const h = harness({ keyStored: true, model: MODEL });
	await flush();
	const steps = all(h.root, "home-empty-step");
	expect(steps).toHaveLength(3);
	expect(textOf(steps[1])).not.toContain("Open Settings to choose one");
	expect(textOf(find(steps[1], "home-empty-text"))).toBe(SHORT);
	expect(steps[1].className).toContain("is-done");
	find(h.root, "onboarding-action").click();
	expect(h.commands).toEqual(["session.new"]);
});

test("no model keeps today's copy and is not marked done", async () => {
	for (const keyStored of [true, false]) {
		const h = harness({ keyStored, model: "" });
		await flush();
		const step = all(h.root, "home-empty-step")[1];
		expect(textOf(find(step, "home-empty-text"))).toBe("Open Settings to choose one");
		expect(step.className).not.toContain("is-done");
	}
	const h = harness({ keyStored: false, model: "" });
	await flush();
	find(h.root, "onboarding-action").click();
	expect(h.commands).toEqual(["settings.open"]);
});

test("a key landing later repoints the action and completes the step in place", async () => {
	const h = harness({ keyStored: false, model: MODEL });
	await flush();
	expect(find(h.root, "onboarding-action").textContent).toBe("Open settings");
	h.setKey(true);
	expect(find(h.root, "onboarding-action").textContent).toBe("New session");
	const step = all(h.root, "home-empty-step")[1];
	expect(step.className).toContain("is-done");
	expect(textOf(find(step, "home-empty-text"))).toBe(SHORT);
});
