import { expect, test } from "bun:test";
import { formatStats, mount } from "./session-menu.js";
import { mount as mountState } from "./state.js";
import { find, make, textOf } from "./test-dom.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness(backend = {}) {
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(listeners)) fn(keys);
		},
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
	const controls = mount(root, ctx);
	return { state, root, calls, controls };
}

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		await fn();
	} finally {
		globalThis.document = prev;
	}
}

async function withClipboard(writeText, fn) {
	const prevDoc = globalThis.document;
	const prevNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	globalThis.document = { createElement: make };
	Object.defineProperty(globalThis, "navigator", {
		configurable: true,
		writable: true,
		value: { clipboard: { writeText } },
	});
	try {
		await fn();
	} finally {
		globalThis.document = prevDoc;
		if (prevNav) Object.defineProperty(globalThis, "navigator", prevNav);
		else delete globalThis.navigator;
	}
}

test("formatStats is one line with tool names, failures and tokens", () => {
	expect(
		formatStats({
			turns: 1,
			toolCalls: { write: 1, grep: 1 },
			failedCalls: 1,
			tokensIn: 150,
			tokensOut: 20,
		}),
	).toBe("1 turns · write×1, grep×1 · 1 failed · 150 in / 20 out");
});

test("export buttons invoke the right format and draw the path", async () => {
	await withDoc(async () => {
		const h = harness({
			"session.export": (a) => ({ ok: true, path: `/data/sessions/s1.${a.format === "json" ? "json" : "md"}` }),
		});
		find(h.root, "session-export").click();
		await tick();
		expect(h.calls).toContainEqual({ name: "session.export", args: { id: "s1", format: "markdown" } });
		expect(textOf(find(h.root, "session-menu-note"))).toContain("/data/sessions/s1.md");
	});
});

test("a refusal is drawn verbatim and names the path", async () => {
	await withDoc(async () => {
		const refusal = 'refusing to export session "s1": "/data/sessions/s1.md" already exists; choose another name.';
		const h = harness({ "session.export": () => Promise.reject(new Error(refusal)) });
		find(h.root, "session-export").click();
		await tick();
		expect(textOf(find(h.root, "session-menu-note"))).toBe(refusal);
	});
});

test("move arms its input first, then commits and refreshes sessions", async () => {
	await withDoc(async () => {
		const h = harness({
			"session.move": () => ({ id: "s1", worktree: "/new", title: "fixture" }),
			"session.list": () => [
				{ id: "s1", title: "fixture", worktree: "/new", model: "", createdAt: 0, updatedAt: 0 },
			],
		});
		const input = find(h.root, "session-move-path");
		const move = find(h.root, "session-move");
		expect(input.hidden).toBe(true);
		move.click();
		expect(input.hidden).toBe(false);
		expect(move.classList.contains("is-armed")).toBe(true);
		input.value = "/new";
		move.click();
		await tick();
		await tick();
		expect(h.state.get("sessions")[0].worktree).toBe("/new");
		expect(textOf(find(h.root, "session-menu-note"))).toBe("Moved to /new");
		expect(input.hidden).toBe(true);
	});
});

test("controls are absent and disabled until a session is active", async () => {
	await withDoc(async () => {
		const h = harness({});
		h.state.set("activeId", null);
		expect(find(h.root, "session-menu").hidden).toBe(true);
		const exportBtn = find(h.root, "session-export");
		expect(exportBtn.disabled).toBe(true);
		expect(exportBtn.title).toBe("No active session");
		const notesBtn = find(h.root, "session-notes");
		expect(notesBtn.disabled).toBe(true);
		expect(notesBtn.title).toContain("Home has no worktree");
		expect(find(h.root, "session-move-path").disabled).toBe(true);
	});
});

test("Copy ID writes exactly the active id and flashes Copied", async () => {
	const writes = [];
	await withClipboard((t) => { writes.push(t); return Promise.resolve(); }, async () => {
		const h = harness();
		const btn = find(h.root, "session-copy-id");
		btn.click();
		await tick();
		expect(writes).toEqual(["s1"]);
		expect(btn.textContent).toBe("Copied");
	});
});

test("the Copied label returns to Copy ID after two seconds", async () => {
	await withClipboard(() => Promise.resolve(), async () => {
		const h = harness();
		const btn = find(h.root, "session-copy-id");
		btn.click();
		await tick();
		expect(btn.textContent).toBe("Copied");
		await new Promise((resolve) => setTimeout(resolve, 2100));
		expect(btn.textContent).toBe("Copy ID");
	});
});

test("Copy ID is disabled with the shared title when no session is active", async () => {
	await withClipboard(() => Promise.resolve(), async () => {
		const h = harness({});
		h.state.set("activeId", null);
		const btn = find(h.root, "session-copy-id");
		expect(btn.disabled).toBe(true);
		expect(btn.title).toBe("No active session");
	});
});

test("a total clipboard failure draws Copy failed in the menu note", async () => {
	await withClipboard(() => Promise.reject(new Error("denied")), async () => {
		const h = harness();
		const btn = find(h.root, "session-copy-id");
		btn.click();
		await tick();
		await tick();
		expect(btn.textContent).toBe("Copy ID");
		expect(textOf(find(h.root, "session-menu-note"))).toBe("Copy failed");
	});
});
