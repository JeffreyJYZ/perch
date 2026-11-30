// Setup surface: one centred column, one primary, the key refusal on the step
// that fixes it, no empty projects announcement, no duplicated composer copy.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { DISABLED_HINT, DISABLED_PLACEHOLDER } from "./composer-dom.js";
import { stepNotice } from "./home-empty.js";
import { refusalFor } from "./refusal-notice.js";
import { flush, harness } from "./onboarding-harness.js";
import { all, find, make, textOf } from "./test-dom.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const HOME = read("home.css");
const SETUP = read("home-setup.css");
const KEY_REFUSAL = refusalFor("model.list refused: provider key is not set");

function buttons(node) {
	const out = [];
	const walk = (item) => {
		if (item.tagName === "button") out.push(item);
		for (const kid of item.children ?? []) walk(kid);
	};
	walk(node);
	return out;
}

function matchingText(node, pattern) {
	const out = [];
	const walk = (item) => {
		if (pattern.test(item.textContent ?? "")) out.push(item);
		for (const kid of item.children ?? []) walk(kid);
	};
	walk(node);
	return out;
}

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

test("home.css carries one setup import after the earlier skin import", () => {
	const setup = HOME.match(/@import url\("\.\/home-setup\.css"\);/g) ?? [];
	const earlier = HOME.match(/@import url\("\.\/home-wave93\.css"\);/g) ?? [];
	expect(setup).toHaveLength(1);
	expect(earlier).toHaveLength(1);
	expect(HOME.indexOf(setup[0])).toBeGreaterThan(HOME.indexOf(earlier[0]));
});

test("the setup sheet is token-only and owns the three frame fixes", () => {
	expect(SETUP).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(SETUP).not.toMatch(/\d+px\b/);
	expect(SETUP).not.toMatch(/box-shadow|text-shadow/);
	expect(SETUP).toContain(".app .onboarding-host:has(.onboarding.home-empty) {");
	expect(SETUP).toContain("align-content: center");
	expect(SETUP).not.toContain("align-content: start");
	expect(SETUP).toContain("flex-direction: column");
	expect(SETUP).toContain("gap: var(--p-space-5)");
	expect(SETUP).toContain("margin-block: 0");
	expect(SETUP).toContain("inline-size: 100%");
	expect(SETUP).toContain(".app:has(.onboarding) > .main > .refusal-host:not([hidden]) { display: none; }");
	expect(SETUP).toContain("grid-template-columns: var(--p-space-5) minmax(0, 1fr)");
	expect(SETUP).toContain("overflow-wrap: anywhere");
	expect(SETUP).toContain("min-block-size: var(--p-row-sm)");
	expect(SETUP).toContain("margin-block-start: var(--p-space-5)");
	expect(SETUP).toContain("var(--p-type-micro-size)/var(--p-type-micro-line)");
});

test("one primary action survives the key refusal", async () => {
	const h = harness({ notice: KEY_REFUSAL });
	await flush();
	const panel = find(h.root, "onboarding");
	expect(all(panel, "onboarding-action")).toHaveLength(1);
	expect(find(panel, "onboarding-action").textContent).toBe("Open settings");
	// One filled primary and one instruction only; the notice says nothing twice.
	expect(all(panel, "primary")).toHaveLength(1);
	expect(buttons(panel).filter((b) => /open settings/i.test(b.textContent ?? ""))).toHaveLength(1);
	expect(buttons(find(panel, "home-step-notice"))).toHaveLength(0);
	find(panel, "onboarding-action").click();
	expect(h.commands).toEqual(["settings.open"]);
});

test("the key notice is attached to the model step, not the page foot", async () => {
	const h = harness({ notice: KEY_REFUSAL });
	await flush();
	const steps = all(h.root, "home-empty-step");
	expect(steps).toHaveLength(3);
	// Exactly one notice, and it belongs to step 02 — never to the page foot.
	expect(all(h.root, "home-step-notice")).toHaveLength(1);
	expect(all(h.root, "notice-refusal")).toHaveLength(0);
	expect(find(steps[1], "home-step-notice").parent).toBe(steps[1]);
	expect(find(steps[1], "home-step-notice")).not.toBeNull();
	expect(find(steps[0], "home-step-notice")).toBeNull();
	expect(find(steps[2], "home-step-notice")).toBeNull();
	const notice = find(steps[1], "home-step-notice");
	expect(textOf(notice)).toContain("No API key");
	// The notice carries the backend's own reason, not a generic restatement of it.
	expect(textOf(notice)).toContain("provider key is not set");
	expect(notice.getAttribute("role")).toBe("status");
	// …and the step's own text does not say the same thing again.
	expect(textOf(find(steps[1], "home-empty-text"))).not.toContain("key");
});

test("a new refusal redraws in place and no other refusal steals the step", async () => {
	const h = harness();
	await flush();
	h.setNotice(KEY_REFUSAL);
	expect(find(all(h.root, "home-empty-step")[1], "home-step-notice")).not.toBeNull();
	h.setNotice(refusalFor("about.get refused: boom"));
	expect(find(all(h.root, "home-empty-step")[1], "home-step-notice")).toBeNull();
});

test("projects are omitted when empty and head their own block when present", async () => {
	const empty = harness();
	await flush();
	expect(find(empty.root, "onboarding-projects")).toBeNull();
	expect(textOf(empty.root)).not.toContain("No projects yet");
	const filled = harness({ entries: [{ worktree: "/repo/a" }] });
	await flush();
	expect(find(filled.root, "onboarding-projects-title").textContent).toBe("Projects");
	expect(all(filled.root, "onboarding-project")).toHaveLength(1);
});

test("placeholder and hint say different things", () => {
	expect(DISABLED_HINT).not.toBe(DISABLED_PLACEHOLDER);
	expect(DISABLED_HINT.toLowerCase()).not.toContain("start a session");
	expect(DISABLED_HINT.toLowerCase()).not.toContain("write");
});

test("the notice builder carries words only, never a second instruction", () => {
	const notice = stepNotice(KEY_REFUSAL);
	expect(buttons(notice)).toHaveLength(0);
	expect(matchingText(notice, /open settings/i)).toHaveLength(0);
	expect(all(notice, "home-step-notice-title")).toHaveLength(1);
	expect(all(notice, "home-step-notice-reason")).toHaveLength(1);
});
