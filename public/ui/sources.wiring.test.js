/** Sources row → Files tab → the same viewer at the app seam. Fake DOM, no launch. */
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mountFilesRail } from "./file-tree.js";
import { mount as mountSources } from "./sources.js";

const tool = (target) => ({ kind: "tool", id: `read:${target}`, name: "read", target, status: "ok" });

function setup(target, read) {
	const savedDocument = globalThis.document;
	const ids = [
		"sidebar",
		"rail-sessions",
		"rail-files",
		"rail-sources",
		"session-pane",
		"file-pane",
		"sources-pane",
		"file-viewer-host",
	];
	const nodes = Object.fromEntries(ids.map((id) => [id, make("div")]));
	const listeners = new Set();
	const calls = [];
	const ctx = {
		state: { get: (key) => (key === "items" ? [tool(target)] : key === "activeId" ? "s1" : undefined) },
		invoke: async (name, args) => {
			calls.push([name, args]);
			if (name === "file.list") return { path: ".", entries: [] };
			if (name === "file.read") return read(args.path);
		},
		subscribe(fn) {
			listeners.add(fn);
		},
		emit(keys) {
			for (const fn of Array.from(listeners)) fn(keys);
		},
	};
	globalThis.document = {
		createElement: make,
		getElementById: (id) => nodes[id] ?? null,
		addEventListener() {},
	};
	const rail = mountFilesRail(ctx, (id) => nodes[id] ?? null);
	const sources = mountSources(nodes["sources-pane"], ctx, {
		openPath: (path, from) => {
			rail.tabs.select("files");
			return rail.tree.open(path, from);
		},
	});
	return {
		nodes,
		calls,
		sources,
		clickRow: () => find(nodes["sources-pane"], "source-path").click(),
		restore() {
			globalThis.document = savedDocument;
		},
	};
}

test("a source row switches to Files and opens that path in the existing viewer", async () => {
	const h = setup("src/a.ts", (path) => ({ path, text: "hello\n", truncated: false }));
	try {
		expect(h.nodes["sources-pane"].hidden).toBe(true);
		expect(h.nodes["file-pane"].hidden).toBe(true);
		h.clickRow();
		await Bun.sleep(0);
		expect(h.nodes["sources-pane"].hidden).toBe(true);
		expect(h.nodes["file-pane"].hidden).toBe(false);
		expect(h.nodes["rail-files"].getAttribute("aria-selected")).toBe("true");
		expect(h.nodes["rail-sources"].getAttribute("aria-selected")).toBe("false");
		const viewer = find(h.nodes["file-viewer-host"], "file-viewer");
		expect(viewer.hidden).toBe(false);
		expect(textOf(find(viewer, "file-viewer-path"))).toBe("src/a.ts");
		expect(textOf(find(viewer, "file-viewer-code"))).toContain("1 │ hello");
		expect(h.calls.some(([name, args]) => name === "file.read" && args?.path === "src/a.ts")).toBe(true);
	} finally {
		h.restore();
	}
});

test("a path that no longer exists shows the viewer's own refusal", async () => {
	const reason = '"gone.ts" is outside the session worktree.';
	const h = setup("gone.ts", () => ({ ok: false, reason }));
	try {
		h.clickRow();
		await Bun.sleep(0);
		expect(textOf(find(h.nodes["file-pane"], "file-note"))).toBe(reason);
		expect(find(h.nodes["file-viewer-host"], "file-viewer").hidden).toBe(true);
	} finally {
		h.restore();
	}
});
