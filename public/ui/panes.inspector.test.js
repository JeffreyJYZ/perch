// Wave 93s — the inspector reads the active session: stored usage, pins, todos and
// branch. No live turn means the empty copy; warn/danger fixtures cross their classes.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { meterClass, WARN_AT, DANGER_AT } from "./panes.js";
import { inspectorData, mountInspector } from "./panes-mount.js";
import { NO_BRANCH, branchValue } from "./header-facts.js";
import { make, textOf } from "./test-dom.js";
import { panesHarness } from "./panes2.harness.js";

const dir = join(import.meta.dir, "../..", "src", "fixtures");
const fixture = (name) => ({
	meta: JSON.parse(readFileSync(join(dir, `${name}.meta.json`), "utf8")),
	usage: readFileSync(join(dir, `${name}.jsonl`), "utf8")
		.split("\n").filter(Boolean).map((line) => JSON.parse(line))
		.find((event) => event.type === "usage").usage,
});
const BASE = fixture("transcript");
const WARN = fixture("transcript-warn");
const DANGER = fixture("transcript-danger");

function ctx(f) {
	const sessions = f ? [f.meta] : [];
	return {
		state: {
			get(key) {
				if (key === "sessions") return sessions;
				if (key === "activeId") return f ? f.meta.id : null;
				if (key === "usage") return f ? f.usage : null;
				return undefined;
			},
		},
		subscribe() {},
	};
}

test("the seeded session renders stored usage, branch, pin and three todos", () => {
	const h = panesHarness();
	try {
		const view = mountInspector(h.root, ctx(BASE));
		expect(textOf(view.meter.root)).toContain("66%");
		expect(textOf(view.meter.root)).toContain("118.4k");
		expect(textOf(view.meter.root)).toContain("180.0k");
		expect(textOf(view.meter.root)).toContain("$0.42");
		expect(view.meter.fill.style.width).toBe(`${(118400 / 180000) * 100}%`);
		expect(view.meter.fill.className).toBe("p-meter-fill");
		expect(textOf(view.branch.root)).toContain("feat/crust-rewrite");
		expect(textOf(view.branch.root)).toContain("a0bb2da");
		expect(textOf(view.branch.root)).toContain("↑2 ↓1");
		expect(view.files.list.children).toHaveLength(1);
		expect(textOf(view.files.list.children[0])).toContain("src/ui/ContextMeter.tsx");
		expect(textOf(view.files.list.children[0])).toContain("42 lines");
		expect(view.todo.list.children).toHaveLength(3);
		const checks = view.todo.list.children.map((row) =>
			row.children.find((node) => node.className.includes("p-todo-check")));
		expect(checks.filter((node) => node.className.includes("is-checked"))).toHaveLength(1);
	} finally { h.restore(); }
});

test("warn and danger fixtures cross their threshold classes", () => {
	const h = panesHarness();
	try {
		const warn = mountInspector(make("div"), ctx(WARN));
		expect(warn.meter.fill.className).toContain("is-warning");
		expect(warn.meter.pct.textContent).toBe("92%");
		expect(meterClass(WARN.percent ?? 92)).toBe("is-warning");
		const danger = mountInspector(make("div"), ctx(DANGER));
		expect(danger.meter.fill.className).toContain("is-danger");
		expect(danger.meter.pct.textContent).toBe("108%");
		expect(meterClass(DANGER.percent ?? 108)).toBe("is-danger");
		expect(WARN_AT).toBeLessThanOrEqual(92);
		expect(108).toBeGreaterThan(DANGER_AT);
	} finally { h.restore(); }
});

test("header chip and inspector share one em-dash branch sentinel", () => {
	const h = panesHarness();
	try {
		const bare = { id: "s1", title: "T", worktree: "", model: "", createdAt: 0, updatedAt: 0 };
		const probe = { state: { get(key) {
			if (key === "sessions") return [bare];
			if (key === "activeId") return "s1";
			return undefined;
		} }, subscribe() {} };
		const view = mountInspector(h.root, probe);
		expect(NO_BRANCH).toBe("—");
		expect(branchValue(probe)).toBe(NO_BRANCH);
		expect(view.branch.name.textContent).toBe(branchValue(probe));
	} finally { h.restore(); }
});

test("the branch slot is neutral only when empty, never for a name", () => {
	const h = panesHarness();
	try {
		const bare = { id: "s1", title: "T", worktree: "", model: "", createdAt: 0, updatedAt: 0 };
		const probe = (branch) => ({ state: { get(key) {
			if (key === "sessions") return [bare];
			if (key === "activeId") return "s1";
			if (key === "branch") return branch;
			return undefined;
		} }, subscribe() {} });
		// The backend's only neutral answer is "", so that is the one form that draws the dash.
		for (const neutral of ["", null, undefined]) {
			expect(mountInspector(make("div"), probe(neutral)).branch.name.textContent).toBe("—");
		}
		// Everything else is the user's own branch, including names that look like a label.
		for (const branch of ["Branch", "branch", "(no branch)", "main", "feat/crust-rewrite"]) {
			expect(mountInspector(make("div"), probe(branch)).branch.name.textContent).toBe(branch);
		}
		// The renderer keeps the same rule when a caller hands it data directly.
		const direct = mountInspector(make("div"), { state: { get() { return undefined; } }, subscribe() {} });
		direct.branch.render({ name: "Branch" });
		expect(direct.branch.name.textContent).toBe("Branch");
		direct.branch.render({ name: "(no branch)" });
		expect(direct.branch.name.textContent).toBe("(no branch)");
		// The block label stays a label: the neutral dash is what an empty branch draws.
		expect(textOf(direct.branch.root)).not.toBe("BRANCH");
		// Pins and todos have no fallback to their block labels, even when empty.
		expect(inspectorData(probe("")).files).toEqual([]);
		expect(inspectorData(probe("")).todo).toEqual([]);
		const hollow = { ...bare, pinned: [{}], todos: [{}] };
		const withHollow = { state: { get(key) {
			if (key === "sessions") return [hollow];
			if (key === "activeId") return "s1";
			return undefined;
		} }, subscribe() {} };
		const data = inspectorData(withHollow);
		expect(data.files[0].name).toBe("");
		expect(data.todo[0].text).toBe("");
		const hollowView = mountInspector(make("div"), withHollow);
		expect(textOf(hollowView.files.list)).not.toContain("FILES IN CONTEXT");
		expect(textOf(hollowView.todo.list)).not.toContain("TODO");
	} finally { h.restore(); }
});

test("a session with no usage keeps the empty copy and throws nothing", () => {
	const h = panesHarness();
	try {
		const view = mountInspector(h.root, ctx(null));
		expect(view.meter.pct.textContent).toBe("—");
		expect(textOf(view.files.empty)).toContain("No files pinned");
		expect(textOf(view.todo.empty)).toContain("No todos");
		expect(inspectorData(ctx(null)).files).toEqual([]);
	} finally { h.restore(); }
});
