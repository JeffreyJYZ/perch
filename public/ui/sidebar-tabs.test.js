// Rail tab order and visibility. Fake DOM, fake bridge; no network, no app.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountRailTabs, moveRailTab, normalizeRailTabs, setRailTabVisible } from "./sidebar-tabs.js";

function harness(order) {
	const host = Object.assign(make("div"), { id: "rail-tabs" });
	const ids = ["rail-sessions", "rail-files", "rail-sources"];
	const tabs = Object.fromEntries(ids.map((id) => {
		const node = Object.assign(make("button"), { id });
		node.className = "rail-tab" + (id === "rail-sessions" ? " is-active" : "");
		host.append(node);
		return [id.slice(5), node];
	}));
	const panes = {
		sessions: Object.assign(make("div"), { id: "session-pane" }),
		files: Object.assign(make("div"), { id: "file-pane", hidden: true }),
		sources: Object.assign(make("div"), { id: "sources-pane", hidden: true }),
	};
	const rail = Object.assign(make("aside"), { id: "sidebar" });
	const byId = (id) => ({
		"rail-tabs": host, sidebar: rail,
		"rail-sessions": tabs.sessions, "rail-files": tabs.files, "rail-sources": tabs.sources,
		"session-pane": panes.sessions, "file-pane": panes.files, "sources-pane": panes.sources,
	}[id] ?? null);
	const state = { settings: { railTabs: order } };
	const ctx = { state, subscribe() {}, get: (k) => state[k] };
	return { host, tabs, panes, rail, ctx, byId };
}

test("unknown ids drop and Sessions is anchored", () => {
	expect(normalizeRailTabs(["bogus", "files", "sources"])).toEqual(["sessions", "files", "sources"]);
	expect(normalizeRailTabs(["sources", "sessions", "sources"])).toEqual(["sources", "sessions"]);
	expect(setRailTabVisible(["sessions", "sources"], "sessions", false)).toEqual(["sessions", "sources"]);
	expect(setRailTabVisible(["sessions", "sources"], "files", true)).toEqual(["sessions", "files", "sources"]);
	expect(moveRailTab(["sessions", "files", "sources"], "sessions", 1)).toEqual(["files", "sessions", "sources"]);
});

test("hiding Files removes its tab from the tablist and redirects its pane", () => {
	const h = harness(["sessions", "sources"]);
	const tabs = mountRailTabs(h.ctx, h.byId);
	expect(h.tabs.files.hidden).toBe(true);
	expect(h.tabs.sessions.hidden).toBe(false);
	expect(h.host.children.map((c) => c.id)).toEqual(["rail-sessions", "rail-sources"]);
	// A source or viewer opening selects Files in the other module; it lands on Sessions.
	h.panes.files.hidden = false;
	tabs.redirect("files");
	expect(tabs.active()).toBe("sessions");
	expect(h.panes.files.hidden).toBe(true);
	expect(h.panes.sessions.hidden).toBe(false);
});

test("reordering follows an order that persists as [sources, sessions, files]", () => {
	const h = harness(["sessions", "files", "sources"]);
	const tabs = mountRailTabs(h.ctx, h.byId);
	tabs.setOrder(["sources", "sessions", "files"]);
	expect(tabs.order()).toEqual(["sources", "sessions", "files"]);
	expect(h.host.children.map((c) => c.id)).toEqual(["rail-sources", "rail-sessions", "rail-files"]);
});
