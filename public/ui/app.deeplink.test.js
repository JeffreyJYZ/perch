// Boot seam: a query selects the session before the default one renders, once.
import { expect, test } from "bun:test";
import { harness } from "./app.harness.js";
import { wrapRouter } from "./deeplink.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

function opens(calls) {
	return calls.filter(([ns, name]) => ns === "app.invoke" && name === "session.open");
}

test("boot with ?session= calls session.open once with that id", async () => {
	const h = harness({ sessions: [] });
	try {
		globalThis.window.location = { search: "?session=sess-42" };
		await boot();
		await Bun.sleep(0);
		const called = opens(h.calls);
		expect(called).toHaveLength(1);
		expect(called[0][2]).toEqual({ id: "sess-42" });
	} finally {
		h.restore();
	}
});

test("boot with no query calls no extra session.open", async () => {
	const h = harness({ sessions: [] });
	try {
		globalThis.window.location = { search: "" };
		await boot();
		await Bun.sleep(0);
		expect(opens(h.calls)).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("wrapRouter keeps the parked title when it creates a session", async () => {
	const calls = [];
	const invoke = async (name, args) => {
		calls.push({ name, args });
		return name === "session.new" ? { id: "s9" } : undefined;
	};
	const router = wrapRouter(() => {}, {
		invoke,
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	await router("session.new", { worktree: "/w/notes", title: "Capture walkthrough" });
	expect(calls.find((call) => call.name === "session.new")?.args).toEqual({
		worktree: "/w/notes",
		title: "Capture walkthrough",
	});
});

test("boot with ?worktree= creates a session there before the default render", async () => {
	const h = harness({ sessions: [] });
	try {
		globalThis.window.location = { search: "?worktree=%2Fwork%2Ffresh" };
		const base = globalThis.window.crust.invoke;
		globalThis.window.crust.invoke = async (name, args) => {
			const answer = await base(name, args);
			return name === "session.new" ? { id: "fresh-1" } : answer;
		};
		await boot();
		await Bun.sleep(0);
		const created = h.calls.find(
			([ns, name, args]) =>
				ns === "app.invoke" && name === "session.new" && args?.worktree === "/work/fresh",
		);
		expect(created).toBeDefined();
		const called = opens(h.calls);
		expect(called).toHaveLength(1);
		expect(called[0][2]).toEqual({ id: "fresh-1" });
	} finally {
		h.restore();
	}
});
