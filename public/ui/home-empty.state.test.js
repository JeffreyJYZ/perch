// The welcome checklist is state, not a fixed script: a step the app can prove is
// satisfied shows its value and the done treatment, and the primary action never
// points back at Settings once a key and model are both present. No app launch.
import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	STEPS,
	primaryAction,
	stepRows,
	stepList,
	welcome,
} from "./home-empty.js";
import { currentProject } from "./home-steps.js";
import { all, find, make, textOf } from "./test-dom.js";

const MODEL = "baidu/ernie-5.5-flash-preview:free";
const SHORT = "ernie 5.5 flash";
const SET = { baseUrl: "https://openrouter.ai/api/v1", model: MODEL, keyStored: true };
const OPEN_COPY = "No model selected";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

const build = (settings, project = "") => stepList({ settings, project });

test("with a model set, step 02 shows the model's short name and reads done", () => {
	const list = build(SET);
	const row = all(list, "home-empty-step")[1];
	expect(textOf(find(row, "home-empty-text"))).toBe(SHORT);
	// The row's text IS the short name; the open-copy phrase must be gone entirely.
	expect(row.className).toContain("is-done");
	expect(row.getAttribute("data-done")).toBe("true");
	expect(row.getAttribute("aria-label")).toContain("done");
});

test("with no model, step 02 keeps today's copy and is not done", () => {
	const list = build({ keyStored: true, model: "" });
	const row = all(list, "home-empty-step")[1];
	expect(textOf(find(row, "home-empty-text"))).toBe(OPEN_COPY);
	expect(row.className).not.toContain("is-done");
	expect(row.getAttribute("data-done")).toBeUndefined();
});

test("the done row keeps its number, heading and the same three rows", () => {
	const list = build(SET, "/repo/perch");
	expect(all(list, "home-empty-step")).toHaveLength(3);
	expect(all(list, "home-empty-index").map(textOf)).toEqual(["01", "02", "03"]);
	expect(all(list, "home-empty-heading").map(textOf)).toEqual(STEPS.map((s) => s[1]));
});

test("with a current project, step 01 shows its name and reads done", () => {
	const list = build(SET, "/repo/perch");
	const row = all(list, "home-empty-step")[0];
	expect(textOf(find(row, "home-empty-text"))).toBe("perch");
	expect(row.className).toContain("is-done");
});

test("with no current project, step 01 keeps today's copy and is not done", () => {
	const list = build(SET);
	const row = all(list, "home-empty-step")[0];
	expect(textOf(find(row, "home-empty-text"))).toBe("Set where this session runs");
	expect(row.className).not.toContain("is-done");
});

test("step 03 is advice and is never marked done, whatever is set", () => {
	for (const project of ["", "/repo/perch"]) {
		const row = all(build(SET, project), "home-empty-step")[2];
		expect(textOf(find(row, "home-empty-text"))).toBe("Type below and press Enter");
		expect(row.className).not.toContain("is-done");
		expect(row.getAttribute("data-done")).toBeUndefined();
	}
});

test("a key and model present: the primary is New session, never Open settings", () => {
	expect(primaryAction(SET)).toBe("session.new");
	const view = welcome(SET);
	expect(view.command).toBe("session.new");
	expect(textOf(find(view.section, "home-empty-primary"))).toBe("New session");
	expect(find(view.section, "home-empty-primary").dataset.command).toBe("session.new");
});

test("a model without a key opens Settings; no model at all does too", () => {
	// The picker cannot list models without a key, so step 02 is not satisfied and
	// the one action still points at Settings.
	expect(primaryAction({ ...SET, keyStored: false })).toBe("settings.open");
	expect(primaryAction({ keyStored: false, model: "" })).toBe("settings.open");
	// A key alone may start a session: existing behaviour, not this fix's to change.
	expect(primaryAction({ keyStored: true, model: "" })).toBe("session.new");
	// The invariant that matters: a done step 02 can never pair with Settings.
	for (const settings of [SET, { keyStored: true, model: MODEL }]) {
		expect(stepRows({ settings })[1].done).toBe(true);
		expect(primaryAction(settings)).toBe("session.new");
	}
});

test("a stale model with no key is never rendered as a satisfied step", () => {
	const view = welcome({ ...SET, keyStored: false });
	const model = all(view.section, "home-empty-step")[1];
	expect(model.className).not.toContain("is-done");
	expect(view.command).toBe("settings.open");
	expect(view.action.textContent).toBe("Open settings");
});

test("stepRows is the only state decision and agrees with the rendered rows", () => {
	for (const project of ["", "/repo/perch"]) {
		const rows = stepRows({ project, settings: SET });
		const rendered = all(build(SET, project), "home-empty-step");
		expect(rows.map((row) => row.hint)).toEqual(
			rendered.map((row) => textOf(find(row, "home-empty-text"))),
		);
		expect(rows.map((row) => row.done)).toEqual(
			rendered.map((row) => row.className.includes("is-done")),
		);
	}
});

test("currentProject claims a folder only when every path it would start agrees", () => {
	expect(currentProject("/launch", [])).toBe("/launch");
	expect(currentProject("/launch", [{ worktree: "/launch" }])).toBe("/launch");
	expect(currentProject("/launch", [{ worktree: "/a" }, { worktree: "/b" }])).toBe("");
	expect(currentProject("", [])).toBe("");
	expect(currentProject("", [{ worktree: "/a" }, { worktree: "/b" }])).toBe("");
});

test("the done treatment reuses the todo row's dim, adds no colour and no strike", async () => {
	const css = await Bun.file(new URL("./home-empty.css", import.meta.url)).text();
	const block = css.slice(css.indexOf(".onboarding.home-empty .home-empty-step.is-done"));
	expect(block).not.toContain("line-through");
	expect(block).toContain("color: var(--text-faint)");
	expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(block).not.toMatch(/--p-(?:danger|accent|success)/);
});
