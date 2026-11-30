// One neutral branch value for the inspector and the session-toolbar chip.
// A non-repo answer reaches both surfaces as data; neither may render it raw.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { NO_BRANCH, branchLabel } from "./header-facts.js";
import { inspectorData } from "./panes-mount.js";
import { mount as mountState } from "./state.js";
import { mount } from "./session-menu.js";
import { find, make } from "./test-dom.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		await fn();
	} finally {
		globalThis.document = prev;
	}
}

function toolbar(branch) {
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		state: null,
	};
	const state = mountState({}, ctx);
	state.set("activeId", "s1");
	state.set("sessions", [
		{ id: "s1", title: "fixture", worktree: "/work", createdAt: 0, updatedAt: 0 },
	]);
	ctx.invoke = async (name) =>
		name === "worktree.branch" ? { ok: true, branch, branches: [] } : undefined;
	const root = make("div");
	mount(root, ctx);
	return { root, state };
}

test("toolbar and inspector produce the same branch string for the same input", async () => {
	for (const [backend, expected] of [
		["(no branch)", NO_BRANCH],
		["main", "main"],
		["feature/branchy", "feature/branchy"],
	]) {
		expect(branchLabel(backend)).toBe(expected);
		const ctx = { state: { get: (key) => (key === "branch" ? backend : undefined) } };
		expect(inspectorData(ctx).branch.name).toBe(expected);
		await withDoc(async () => {
			const h = toolbar(backend);
			await tick();
			expect(find(h.root, "session-branch").textContent).toBe(expected);
		});
	}
});

test("both surfaces import the one helper instead of restating the neutral check", () => {
	for (const file of ["panes.js", "panes-mount.js", "session-branch.js"]) {
		const source = read(new URL(file, import.meta.url), "utf8");
		expect(source, file).toContain('branchLabel } from "./header-facts.js"');
		expect(source, file).not.toContain("(no branch)");
		expect(source, file).not.toContain("?:branch");
	}
	expect(read(new URL("header-facts.js", import.meta.url), "utf8")).toContain(
		"export function branchLabel",
	);
});
