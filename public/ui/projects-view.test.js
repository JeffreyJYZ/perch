// Projects chip in the Sessions pane: fake DOM, fake bridge, no app, no network.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, has, make, textOf } from "./test-dom.js";
import { mountProjectsView } from "./projects-view.js";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const src = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

const sessions = [
	{ id: "a1", title: "Alpha", worktree: "/repo/alpha", updatedAt: 300 },
	{ id: "b1", title: "Beta", worktree: "/repo/beta", updatedAt: 200 },
	{ id: "a2", title: "Alpha 2", worktree: "/repo/alpha", updatedAt: 100 },
];

function harness({ sessions: list = sessions, projects = {} } = {}) {
	const previous = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag) };
	const fieldset = make("fieldset");
	fieldset.className = "session-view";
	const chips = {};
	const labels = {};
	for (const value of ["all", "recent", "unread"]) {
		const input = make("input");
		input.type = "radio";
		input.name = "sessionView";
		input.value = value;
		input.id = "session-view-" + value;
		input.className = "session-view-input visually-hidden";
		input.checked = value === "all";
		const label = make("label");
		label.className = "session-view-segment" + (value === "all" ? " is-selected" : "");
		label.textContent = value[0].toUpperCase() + value.slice(1);
		label.setAttribute("for", input.id);
		fieldset.append(input, label);
		chips[value] = input;
		labels[value] = label;
	}
	const sessionList = make("ul");
	sessionList.className = "session-list";
	const pane = make("div");
	pane.id = "session-pane";
	pane.append(fieldset, sessionList);

	const filter = make("input");
	filter.className = "session-filter";
	const inputs = [];
	filter.addEventListener("input", () => inputs.push(filter.value));
	const ctx = {
		state: { sessions: list, get(key) { return this[key]; } },
		invoke: async (name) => (name === "projects.list" ? { projects } : undefined),
		subscribe: () => () => {},
	};
	const ui = mountProjectsView(ctx, {
		viewFieldset: fieldset,
		sessionList,
		onSelect(worktree) {
			filter.value = worktree;
			filter.fire("input");
		},
	});
	return {
		ui,
		fieldset,
		sessionList,
		pane,
		chips,
		labels,
		filter,
		inputs,
		flush: () => new Promise((resolve) => setTimeout(resolve, 0)),
		rows: () => all(pane, "project-row"),
		selectProjects() {
			ui.input.checked = true;
			ui.input.fire("change");
		},
		stop() {
			ui.stop();
			globalThis.document = previous;
		},
	};
}

test("two worktrees draw two rows with counts, saved name, mono path and dot", async () => {
	const h = harness({ projects: { "/repo/alpha": { name: "My Alpha", color: "green" } } });
	try {
		await h.flush();
		expect(h.ui.input.hidden).toBe(false);
		expect(h.ui.label.hidden).toBe(false);
		h.selectProjects();
		expect(h.sessionList.hidden).toBe(true);
		expect(h.ui.list.hidden).toBe(false);
		const rows = h.rows();
		expect(rows.length).toBe(2);
		const alpha = rows.find((row) => row.getAttribute("data-worktree") === "/repo/alpha");
		expect(textOf(find(alpha, "project-name"))).toBe("My Alpha");
		expect(textOf(find(alpha, "project-path"))).toBe("/repo/alpha");
		expect(textOf(find(alpha, "project-count"))).toBe("2");
		expect(find(alpha, "project-dot").getAttribute("data-color")).toBe("green");
		const beta = rows.find((row) => row.getAttribute("data-worktree") === "/repo/beta");
		expect(textOf(find(beta, "project-name"))).toBe("beta"); // folder basename
		expect(textOf(find(beta, "project-count"))).toBe("1");
		expect(find(beta, "project-dot")).toBe(null);
	} finally {
		h.stop();
	}
});

test("selecting a project sets the search field, fires input and returns to the All chip", async () => {
	const h = harness();
	try {
		await h.flush();
		h.selectProjects();
		const beta = h.rows().find((row) => row.getAttribute("data-worktree") === "/repo/beta");
		find(beta, "project-select").click();
		expect(h.filter.value).toBe("/repo/beta");
		expect(h.inputs).toEqual(["/repo/beta"]);
		expect(h.chips.all.checked).toBe(true);
		expect(h.ui.input.checked).toBe(false);
		expect(has(h.labels.all, "is-selected")).toBe(true);
		expect(has(h.ui.label, "is-selected")).toBe(false);
		expect(h.sessionList.hidden).toBe(false);
		expect(h.ui.list.hidden).toBe(true);
	} finally {
		h.stop();
	}
});

test("one worktree hides the chip, like the rows did before", async () => {
	const h = harness({ sessions: [{ id: "a", worktree: "/repo/alpha" }] });
	try {
		await h.flush();
		expect(h.rows().length).toBe(1);
		expect(h.ui.input.hidden).toBe(true);
		expect(h.ui.label.hidden).toBe(true);
	} finally {
		h.stop();
	}
});

test("fourth chip wraps in the pane; rail tabs stay the three static ones", () => {
	const override = css("./projects-view.css");
	expect(override).not.toContain("#rail-tabs");
	expect(override).not.toContain("position: absolute");
	expect(src("./projects-view.js")).not.toContain("rail-tabs");
	expect(css("./sidebar.css")).toContain(".session-view { flex-wrap: wrap; row-gap: 4px; }");
	const page = src("../index.html");
	expect((page.match(/class="rail-tab[\s"]/g) || []).length).toBe(3);
	// Four chips at 11px + 14px label padding exceed the 151px rail content width.
	const content = 176 - 2 * 12 - 1;
	const labels = ["All", "Recent", "Unread", "Projects"];
	const total = labels.reduce((sum, label) => sum + 11 * 0.6 * label.length + 14, 0);
	expect(total).toBeGreaterThan(content);
	expect(css("../style-layout.css")).toContain("grid-template-columns: 176px minmax(0, 1fr)");
});
