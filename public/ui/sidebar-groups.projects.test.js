// Project names and dots on the rail. Fake DOM and fake bridge; no app, no network.
import { afterEach, expect, test } from "bun:test";
import { mount } from "./sidebar.js";
import { all, find, make, textOf } from "./test-dom.js";
import { loadProjects, resetProjects, setProjects, setProjectsInvoke } from "./sidebar-groups.js";

const sessions = [
	{ id: "a1", title: "Alpha old", worktree: "/repo/alpha", updatedAt: 100 },
	{ id: "b1", title: "Beta", worktree: "/repo/beta", updatedAt: 300 },
];
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness(initial = {}) {
	const previous = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag) };
	const saved = structuredClone(initial);
	const calls = [];
	let refusal = null;
	const invoke = async (name, args = {}) => {
		calls.push([name, args]);
		if (name === "unread.list") return {};
		if (name === "projects.list") return { ok: true, projects: saved };
		if (name === "projects.save") {
			if (refusal) throw new Error(refusal);
			const entry = { ...(saved[args.worktree] ?? {}) };
			if (args.name) entry.name = args.name;
			else delete entry.name;
			if (Object.keys(entry).length) saved[args.worktree] = entry;
			else delete saved[args.worktree];
			return { ok: true, projects: saved };
		}
		return true;
	};
	setProjectsInvoke(invoke);
	setProjects(initial);
	const subs = new Set();
	const state = {
		sessions,
		activeId: null,
		get(key) { return this[key]; },
		set(key, value) { this[key] = value; for (const fn of Array.from(subs)) fn([key]); },
	};
	const ctx = {
		state,
		subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
		invoke,
		command: async () => {},
	};
	const root = make("div");
	const ui = mount(root, ctx);
	const lists = all(root, "session-list");
	return {
		ui,
		invoke,
		calls,
		refuse(text) { refusal = text; },
		summaries: () => all(lists[0], "worktree-summary"),
		summaryFor(label) {
			return this.summaries().find((node) => textOf(find(node, "worktree-name")) === label);
		},
		stop() { ui.stop(); globalThis.document = previous; resetProjects(); },
	};
}

afterEach(() => resetProjects());

test("a saved name replaces the folder basename on the group header", async () => {
	const h = harness({ "/repo/alpha": { name: "My Alpha", color: "green" } });
	try {
		await loadProjects();
		const summary = h.summaryFor("MY ALPHA");
		expect(summary).toBeTruthy();
		expect(find(summary, "worktree-name").getAttribute("title")).toBe("My Alpha");
		expect(h.summaryFor("ALPHA")).toBeUndefined();
	} finally {
		h.stop();
	}
});

test("the accent dot carries the saved token, not a colour chosen in the page", async () => {
	const h = harness({ "/repo/alpha": { name: "My Alpha", color: "green" } });
	try {
		await loadProjects();
		const dots = all(h.summaryFor("MY ALPHA"), "project-dot");
		expect(dots.length).toBe(1);
		expect(dots[0].getAttribute("data-color")).toBe("green");
		expect(all(h.summaryFor("BETA"), "project-dot").length).toBe(0);
	} finally {
		h.stop();
	}
});

test("clearing the name through Rename project restores the basename", async () => {
	const h = harness({ "/repo/alpha": { name: "My Alpha" } });
	try {
		await loadProjects();
		const summary = h.summaryFor("MY ALPHA");
		find(summary, "project-rename").click();
		const input = find(summary, "project-rename-input");
		expect(input.value).toBe("My Alpha");
		input.value = "   ";
		input.fire("keydown", { key: "Enter" });
		await flush();
		expect(textOf(find(h.summaryFor("ALPHA"), "worktree-name"))).toBe("ALPHA");
		expect(h.calls.filter(([name]) => name === "projects.save")).toEqual([
			["projects.save", { worktree: "/repo/alpha", name: "" }],
		]);
	} finally {
		h.stop();
	}
});

test("Enter while composing does not save, and a refusal keeps the old name", async () => {
	const h = harness({ "/repo/alpha": { name: "My Alpha" } });
	try {
		await loadProjects();
		const summary = h.summaryFor("MY ALPHA");
		find(summary, "project-rename").click();
		const input = find(summary, "project-rename-input");
		input.value = "Half typed";
		input.fire("keydown", { key: "Enter", isComposing: true });
		input.fire("keydown", { key: "Enter", keyCode: 229 });
		expect(h.calls.filter(([name]) => name === "projects.save").length).toBe(0);
		h.refuse("projects.save needs a known worktree");
		input.fire("keydown", { key: "Enter" });
		await flush();
		expect(h.summaryFor("MY ALPHA")).toBeTruthy();
		expect(h.summaryFor("HALF TYPED")).toBeUndefined();
	} finally {
		h.stop();
	}
});
