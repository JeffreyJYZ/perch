import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { mount } from "./session-menu.js";
import { all, find, make, textOf } from "./test-dom.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const DIRTY = "the worktree has uncommitted changes; commit or stash first";

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		await fn();
	} finally {
		globalThis.document = prev;
	}
}

function harness(backend = {}) {
	const listeners = new Set();
	const ctx = {
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
		emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
		state: null,
	};
	const state = mountState({}, ctx);
	state.set("activeId", "s1");
	state.set("sessions", [
		{ id: "s1", title: "fixture", worktree: "/work", model: "", createdAt: 0, updatedAt: 0 },
	]);
	const calls = [];
	ctx.invoke = async (name, args) => {
		calls.push({ name, args });
		const value = backend[name];
		return typeof value === "function" ? await value(args) : value;
	};
	const root = make("div");
	mount(root, ctx);
	const dialog = find(root, "session-branch-dialog");
	dialog.open = false;
	dialog.showModal = () => { dialog.open = true; };
	dialog.close = () => { dialog.open = false; };
	return { state, root, calls, dialog };
}

const branches = (branch) => ({
	"worktree.branch": () => ({ ok: true, branch, branches: ["main", "dev", "alpha"] }),
});

test("the branch button sits beside Move and shows the current branch", async () => {
	await withDoc(async () => {
		const h = harness(branches("main"));
		await tick();
		const row = find(h.root, "session-menu-row");
		const classes = row.children.map((node) => node.className.split(" ")[0]);
		expect(classes.indexOf("session-branch")).toBe(classes.indexOf("session-move") + 1);
		expect(find(h.root, "session-branch").textContent).toBe("main");
	});
});

test("clicking lists the branches in a native modal with the current one marked", async () => {
	await withDoc(async () => {
		const h = harness(branches("main"));
		find(h.root, "session-branch").click();
		await tick();
		expect(h.dialog.open).toBe(true);
		const options = all(h.root, "session-branch-option");
		expect(options.map((node) => find(node, "project-name").textContent)).toEqual([
			"main", "dev", "alpha",
		]);
		expect(options[0].autofocus).toBe(true);
		expect(textOf(options[0])).toContain("current");
	});
});

test("choosing a branch checks it out and redraws the branch text", async () => {
	await withDoc(async () => {
		let current = "main";
		const h = harness({
			"worktree.branch": () => ({ ok: true, branch: current, branches: ["main", "dev", "alpha"] }),
			"worktree.checkout": (args) => { current = args.branch; return { ok: true, branch: args.branch }; },
		});
		await tick();
		find(h.root, "session-branch").click();
		await tick();
		all(h.root, "session-branch-option").find((node) => node.dataset.branch === "dev").click();
		await tick();
		await tick();
		expect(h.calls).toContainEqual({ name: "worktree.checkout", args: { id: "s1", branch: "dev" } });
		expect(textOf(find(h.root, "session-menu-note"))).toBe("Switched to dev");
		expect(find(h.root, "session-branch").textContent).toBe("dev");
		expect(h.dialog.open).toBe(false);
	});
});

test("a dirty-tree refusal is drawn verbatim and the label stays put", async () => {
	await withDoc(async () => {
		const h = harness({
			...branches("main"),
			"worktree.checkout": () => Promise.reject(new Error(DIRTY)),
		});
		await tick();
		find(h.root, "session-branch").click();
		await tick();
		all(h.root, "session-branch-option")[1].click();
		await tick();
		await tick();
		expect(textOf(find(h.root, "session-menu-note"))).toBe(DIRTY);
		expect(find(h.root, "session-branch").textContent).toBe("main");
	});
});

test("a mid-turn session refuses in one sentence without a checkout call", async () => {
	await withDoc(async () => {
		const h = harness({
			...branches("main"),
			"worktree.checkout": () => ({ ok: true, branch: "dev" }),
		});
		await tick();
		h.state.set("turn", "running");
		find(h.root, "session-branch").click();
		await tick();
		all(h.root, "session-branch-option")[1].click();
		await tick();
		expect(textOf(find(h.root, "session-menu-note"))).toBe("a turn is running");
		expect(h.calls.filter((call) => call.name === "worktree.checkout")).toEqual([]);
	});
});

test("the branch control is disabled and unnamed without an active session", async () => {
	await withDoc(async () => {
		const h = harness(branches("main"));
		h.state.set("activeId", null);
		const button = find(h.root, "session-branch");
		expect(button.disabled).toBe(true);
		expect(button.title).toBe("No active session");
	});
});

test("a folder without git keeps the neutral Branch state with no banner or note", async () => {
	await withDoc(async () => {
		const h = harness({ "worktree.branch": () => ({ ok: true, branch: "", branches: [] }) });
		await tick();
		expect(find(h.root, "session-branch").textContent).toBe("Branch");
		expect(textOf(find(h.root, "session-menu-note"))).toBe("");
		expect(h.state.get("error") ?? "").toBe("");
	});
});

test("a real branch-list failure still surfaces in the menu note", async () => {
	await withDoc(async () => {
		const reason = "branch list failed: fatal: Permission denied";
		const h = harness({ "worktree.branch": () => Promise.reject(new Error(reason)) });
		await tick();
		find(h.root, "session-branch").click();
		await tick();
		expect(textOf(find(h.root, "session-menu-note"))).toBe(reason);
	});
});
