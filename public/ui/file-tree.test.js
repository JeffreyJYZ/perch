/** The tree and viewer at the module seam: fake DOM, no app launch, no network. */
import { afterEach, expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount, mountRailTabs } from "./file-tree.js";

let savedDocument;
let keys;

afterEach(() => {
	if (savedDocument) globalThis.document = savedDocument;
});

function setup(answers, activeId = "s1") {
	savedDocument = globalThis.document;
	keys = [];
	const body = make("body");
	const host = make("div");
	host.id = "file-viewer-host";
	body.append(host);
	globalThis.document = {
		body,
		createElement: make,
		getElementById: (id) => (id === "file-viewer-host" ? host : null),
		addEventListener(type, fn) {
			if (type === "keydown") keys.push(fn);
		},
	};
	const calls = [];
	const ctx = {
		invoke: async (name, args) => {
			calls.push([name, args]);
			return answers[name]?.(args);
		},
		state: { get: () => activeId },
		subscribe() {},
	};
	return {
		ctx,
		calls,
		host,
		fireKey: (key) => keys.forEach((fn) => fn({ key, preventDefault() {} })),
	};
}

const listing = {
	"file.list": (args) =>
		args.path === "src"
			? { path: "src", entries: [{ name: "a.ts", kind: "file", size: 6 }] }
			: {
					path: ".",
					entries: [
						{ name: "src", kind: "dir", size: 0 },
						{ name: "readme.md", kind: "file", size: 6 },
					],
				},
};

test("a folder row expands in place and loads its children once", async () => {
	const h = setup(listing);
	const root = make("div");
	const tree = mount(root, h.ctx);
	await tree.load();
	expect(all(root, "file-row-dir")).toHaveLength(1);
	expect(all(root, "file-row-file")).toHaveLength(1);
	const details = find(root, "file-dir");
	details.open = true;
	details.fire("toggle");
	await Bun.sleep(0);
	expect(all(root, "file-row-file")).toHaveLength(2);
	details.open = false;
	details.fire("toggle");
	details.open = true;
	details.fire("toggle");
	await Bun.sleep(0);
	expect(h.calls.filter(([name]) => name === "file.list")).toHaveLength(2);
});

test("a file row opens the viewer with a numbered pre and no truncation note", async () => {
	const h = setup({
		...listing,
		"file.read": () => ({ path: "readme.md", text: "hello\nworld\n", bytes: 12, truncated: false }),
	});
	const root = make("div");
	const tree = mount(root, h.ctx);
	await tree.load();
	find(root, "file-open").click();
	await Bun.sleep(0);
	const viewer = find(h.host, "file-viewer");
	expect(viewer.hidden).toBe(false);
	expect(textOf(find(h.host, "file-viewer-path"))).toBe("readme.md");
	expect(textOf(find(h.host, "file-viewer-code"))).toContain("1 │ hello");
	expect(textOf(find(h.host, "file-viewer-code"))).toContain("2 │ world");
	expect(find(h.host, "file-viewer-note").hidden).toBe(true);
});

test("a truncated read says so above the text", async () => {
	const h = setup({
		...listing,
		"file.read": () => ({ path: "big.txt", text: "x", bytes: 524288, truncated: true }),
	});
	const root = make("div");
	const tree = mount(root, h.ctx);
	await tree.load();
	find(root, "file-open").click();
	await Bun.sleep(0);
	const note = find(h.host, "file-viewer-note");
	expect(note.hidden).toBe(false);
	expect(textOf(note)).toBe("Showing the first 512 KiB.");
});

test("a refusal is drawn verbatim in the rail note", async () => {
	const reason = '"../x" is outside the session worktree.';
	const h = setup({ "file.list": () => ({ ok: false, reason }) });
	const root = make("div");
	const tree = mount(root, h.ctx);
	await tree.load();
	expect(textOf(find(root, "file-note"))).toBe(reason);
	expect(find(h.host, "file-viewer").hidden).toBe(true);
});

test("Escape closes the viewer", async () => {
	const h = setup({
		...listing,
		"file.read": () => ({ path: "readme.md", text: "hello\n", bytes: 6, truncated: false }),
	});
	const root = make("div");
	const tree = mount(root, h.ctx);
	await tree.load();
	find(root, "file-open").click();
	await Bun.sleep(0);
	expect(find(h.host, "file-viewer").hidden).toBe(false);
	h.fireKey("Escape");
	expect(find(h.host, "file-viewer").hidden).toBe(true);
});

test("an empty directory gets one muted line", async () => {
	const h = setup({ "file.list": () => ({ path: ".", entries: [] }) });
	const root = make("div");
	const tree = mount(root, h.ctx);
	await tree.load();
	expect(textOf(find(root, "file-empty"))).toBe("This directory is empty. Choose another directory in the Files rail.");
});

test("rail tabs switch panes and keep their selected state in sync", () => {
	const parts = {
		rail: make("aside"),
		sessionsTab: make("button"),
		filesTab: make("button"),
		sessionPane: make("div"),
		filePane: make("div"),
	};
	const switches = [];
	const tabs = mountRailTabs(parts, (which) => switches.push(which));
	expect(parts.sessionPane.hidden).toBe(false);
	expect(parts.filePane.hidden).toBe(true);
	parts.filesTab.click();
	expect(parts.sessionPane.hidden).toBe(true);
	expect(parts.filePane.hidden).toBe(false);
	expect(parts.filesTab.getAttribute("aria-selected")).toBe("true");
	expect(parts.rail.dataset.rail).toBe("files");
	expect(switches).toEqual(["sessions", "files"]);
	tabs.select("sessions");
	expect(parts.sessionPane.hidden).toBe(false);
});
