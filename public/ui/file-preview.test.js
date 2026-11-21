/** Preview row action at the module seam: stubbed crust, fake DOM, no app, no network. */
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mountRowActions } from "./file-actions.js";
import { createPreview } from "./file-preview.js";

const REFUSAL =
	'preview.show: "/repo/main/src/a.ts" is outside fs.scope; use opener.openPath to open the file in its own app';

function rig({ answer, refused = "", worktree = "/repo/main" } = {}) {
	const savedDoc = globalThis.document;
	const savedWin = globalThis.window;
	const body = make("body");
	const head = make("div");
	head.className = "file-viewer-head";
	const doc = {
		body,
		createElement: make,
		querySelector: (sel) => (sel === ".file-viewer-head" ? head : null),
		listeners: {},
		addEventListener(type, fn) {
			(this.listeners[type] ||= []).push(fn);
		},
		fire(type, event = {}) {
			for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, ...event });
		},
	};
	globalThis.document = doc;
	const calls = [];
	const crust = {
		invoke: async (ns, cmd, args) => {
			calls.push([ns, cmd, args]);
			if (ns === "preview" && refused) throw new Error(refused);
			return answer ?? { ok: true, visible: true };
		},
	};
	globalThis.window = { crust };
	const row = make("li");
	const preview = createPreview({
		crust,
		worktreeOf: () => worktree,
		toAbsolute: (wt, path) => `${wt}/${path}`,
		rowOf: () => row,
	});
	return {
		body, head, row, calls, preview, doc,
		restore() {
			globalThis.document = savedDoc;
			globalThis.window = savedWin;
		},
	};
}

test("Preview asks the plugin once with the absolute file path", async () => {
	const r = rig();
	try {
		await r.preview.show("src/a.ts");
		expect(r.calls).toEqual([["preview", "show", { path: "/repo/main/src/a.ts" }]]);
		expect(textOf(find(r.row, "file-action-refusal"))).toBe("");
	} finally {
		r.restore();
	}
});

test("a second Preview press hides; Escape hides only while the panel is open", async () => {
	const r = rig();
	try {
		await r.preview.show("src/a.ts");
		await r.preview.show("src/a.ts");
		expect(r.calls).toEqual([
			["preview", "show", { path: "/repo/main/src/a.ts" }],
			["preview", "hide", {}],
		]);
		r.calls.length = 0;
		await r.preview.show("src/a.ts");
		r.doc.fire("keydown", { key: "Escape" });
		await Bun.sleep(0);
		r.doc.fire("keydown", { key: "Escape" });
		await Bun.sleep(0);
		expect(r.calls).toEqual([
			["preview", "show", { path: "/repo/main/src/a.ts" }],
			["preview", "hide", {}],
		]);
	} finally {
		r.restore();
	}
});

test("a refusal is drawn verbatim under the row with no opener.openPath call", async () => {
	const r = rig({ refused: REFUSAL });
	try {
		await r.preview.show("src/a.ts");
		expect(textOf(find(r.row, "file-action-refusal"))).toBe(REFUSAL);
		expect(r.calls.filter(([ns, cmd]) => ns === "opener" && cmd === "openPath")).toEqual([]);
		expect(r.calls).toEqual([["preview", "show", { path: "/repo/main/src/a.ts" }]]);
	} finally {
		r.restore();
	}
});

test("a typed not-implemented answer draws its own message verbatim", async () => {
	const message = "Linux has no embedded system preview; use opener.openPath to open the file in its own app";
	const r = rig({ answer: { ok: false, code: "not-implemented", message } });
	try {
		await r.preview.show("src/a.ts");
		expect(textOf(find(r.row, "file-action-refusal"))).toBe(message);
		expect(r.calls.filter(([ns, cmd]) => ns === "opener" && cmd === "openPath")).toEqual([]);
	} finally {
		r.restore();
	}
});

test("the viewer head gains a Close preview control that hides once", async () => {
	const r = rig();
	try {
		await r.preview.show("src/a.ts");
		const button = find(r.head, "file-preview-close");
		expect(button?.textContent).toBe("Close preview");
		expect(button.hidden).toBe(false);
		button.click();
		await Bun.sleep(0);
		expect(r.calls.filter(([, cmd]) => cmd === "hide")).toHaveLength(1);
		expect(button.hidden).toBe(true);
	} finally {
		r.restore();
	}
});

test("the row menu offers Preview alongside the three existing actions", async () => {
	const r = rig();
	try {
		const ctx = {
			invoke: async () => ({ ok: true }),
			state: {
				get: (key) =>
					key === "activeId" ? "s1"
					: key === "sessions" ? [{ id: "s1", worktree: "/repo/main" }]
					: undefined,
			},
		};
		const row = make("li");
		mountRowActions(row, "src/a.ts", ctx, () => {}, () => {});
		const menu = find(r.body, "file-actions-menu");
		expect(menu.children[0].children.map(textOf)).toEqual([
			"Reveal in Finder", "Copy path", "Download copy…", "Preview",
		]);
		row.fire("contextmenu", { clientX: 10, clientY: 20 }); // sets the menu's row path
		find(menu, "file-action-preview").click();
		await Bun.sleep(0);
		expect(r.calls).toEqual([["preview", "show", { path: "/repo/main/src/a.ts" }]]);
	} finally {
		r.restore();
	}
});
