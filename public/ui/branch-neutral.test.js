// One neutral branch value for the inspector and the session-toolbar chip.
// The backend's no-branch answer is data from git, never a string placeholder.
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { NO_BRANCH, branchLabel } from "./header-facts.js";
import { buildBranch } from "./panes.js";
import { inspectorData } from "./panes-mount.js";
import { mountDetails } from "./session-details.js";
import { mount as mountState } from "./state.js";
import { mount } from "./session-menu.js";
import { all, find, make, textNode, textOf } from "./test-dom.js";

const DIR = new URL("./", import.meta.url);
const read = (name) => readFileSync(new URL(name, DIR), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

// Proof, not a remembered string. src/git/branch.ts:38 defaults the current
// branch to "", :49 returns that same "" when the folder is not a repo, and
// :59 publishes it as `branch`. src/git/branch.test.ts:109 pins the answer.
const BACKEND = readFileSync(new URL("../../src/git/branch.ts", DIR), "utf8");

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make, createTextNode: textNode };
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

async function details(branch) {
	const ctx = { subscribe() {}, state: null };
	const state = mountState({}, ctx);
	ctx.state = state;
	state.set("activeId", "s1");
	state.set("sessions", [{ id: "s1", title: "fixture", worktree: "/work", model: "" }]);
	ctx.invoke = async (name) => (name === "worktree.branch" ? { ok: true, branch } : { ok: true });
	const root = make("div");
	const button = make("button");
	root.append(button);
	mountDetails(button, ctx, root);
	const dialog = find(root, "session-details-dialog");
	dialog.open = false;
	dialog.showModal = () => {
		dialog.open = true;
	};
	button.click();
	await tick();
	const row = all(root, "session-details-value").find((node) => node.dataset.detail === "branch");
	return textOf(row);
}

test("the backend answers with an empty branch, never a string sentinel", () => {
	expect(BACKEND).toContain('?? ""');
	expect(BACKEND).toContain("return { current: \"\", branches: [] }");
	expect(BACKEND).toContain("return { ok: true, branch: current, branches }");
});

test("all four surfaces agree: empty is neutral, every real name is verbatim", async () => {
	for (const [backend, expected] of [
		["", NO_BRANCH], // the backend's actual no-branch answer
		[null, NO_BRANCH],
		[undefined, NO_BRANCH],
		// "Branch" is a legal git branch name, so it is data like any other name.
		["Branch", "Branch"],
		["branch", "branch"],
		["(no branch)", "(no branch)"],
		["main", "main"],
		["feature/branchy", "feature/branchy"],
	]) {
		expect(branchLabel(backend)).toBe(expected);
		const ctx = { state: { get: (key) => (key === "branch" ? backend : undefined) } };
		expect(inspectorData(ctx).branch.name).toBe(expected);
		await withDoc(async () => {
			expect(buildBranch(document, { name: backend }).name.textContent).toBe(expected);
			const h = toolbar(backend);
			await tick();
			expect(find(h.root, "session-branch").textContent).toBe(expected);
			expect(await details(backend)).toBe(expected);
		});
	}
});

test("the helper's neutral case is empty or missing, with no sentinel table", () => {
	const source = read("header-facts.js");
	// A name-shaped alias would hide a real branch, so only the empty test may live here.
	expect(source).not.toContain("RETIRED_SENTINEL");
	expect(source).not.toContain("(no branch)");
	expect(branchLabel("")).toBe(NO_BRANCH);
	expect(branchLabel("   ")).toBe("   ");
});

test("each known branch surface imports the helper, none restates the check", () => {
	for (const file of ["panes.js", "panes-mount.js", "session-branch.js", "session-details.js"]) {
		const source = read(file);
		expect(source, file).toContain('branchLabel } from "./header-facts.js"');
		expect(source, file).not.toContain("?:branch");
	}
	expect(read("header-facts.js")).toContain("export function branchLabel");
});

// Partial guard: catches a new direct textContent/innerText assignment on a line
// that mentions branch. An intermediate variable with no "branch" on that line
// still slips through, so this is a tripwire, not proof of full coverage.
test("no shipped module renders branch text without the helper", () => {
	const shipped = readdirSync(DIR).filter(
		(file) => file.endsWith(".js") && !file.includes(".test."),
	);
	for (const file of shipped) {
		const source = read(file);
		const renders = source
			.split("\n")
			.some(
				(line) =>
					/\bbranch\b/.test(line) && /textContent|innerText/.test(line) && /\+=|=/.test(line),
			);
		if (!renders) continue;
		expect(source, `${file} renders branch text without branchLabel`).toContain("branchLabel");
	}
});
