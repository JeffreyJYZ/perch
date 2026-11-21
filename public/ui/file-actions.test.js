/** File-row actions at the module seam: fake DOM, injected seams, no app, no network. */
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { ACTIONS, absoluteDirectory, createFileActions, mountRowActions, parts } from "./file-actions.js";

function rig({
	read,
	panel = { paths: ["/out/readme.md"] },
	refuse = "",
	clipError = "",
	worktree = "/repo/main",
} = {}) {
	const saved = globalThis.document;
	const savedWindow = globalThis.window;
	const body = make("body");
	globalThis.document = { body, head: make("head"), createElement: make };
	const calls = [];
	const notes = [];
	const warns = [];
	const pasted = [];
	const crust = {
		invoke: async (ns, cmd, args) => {
			calls.push([ns, cmd, args]);
			if (refuse === `${ns}:${cmd}`) throw new Error("forbidden");
			if (ns === "dialog" && cmd === "savePanel") return structuredClone(panel);
			return { ok: true };
		},
	};
	const clipboard = {
		writeText: async (text) => {
			pasted.push(text);
			if (clipError) throw new Error(clipError);
		},
	};
	globalThis.window = { crust };
	const ctx = {
		invoke: async (name, args, options) => {
			calls.push(["app", name, args]);
			if (!read) return { path: args.path, text: "hello\n", truncated: false };
			return typeof read === "function" ? read(args, options) : read;
		},
		state: {
			get: (key) =>
				key === "activeId" ? "s1"
				: key === "sessions" ? [{ id: "s1", worktree }]
				: undefined,
		},
	};
	const note = (text) => notes.push(text);
	const warn = (line) => warns.push(line);
	const actions = createFileActions({ ctx, note, warn, crust, clipboard });
	return {
		body, calls, notes, warns, pasted, ctx, note, warn, actions,
		restore() {
			globalThis.document = saved;
			globalThis.window = savedWindow;
		},
	};
}

test("parts splits a nested row once; a root row keeps its name", () => {
	expect(parts("src/a.ts")).toEqual({ parent: "src", name: "a.ts" });
	expect(parts("readme.md")).toEqual({ parent: "", name: "readme.md" });
	expect(absoluteDirectory("/repo/main/", "src/a.ts")).toBe("/repo/main/src");
	expect(absoluteDirectory("/repo/main", "readme.md")).toBe("/repo/main");
});

test("reveal opens the file's directory, never the file", async () => {
	const r = rig();
	try {
		await r.actions.reveal("src/a.ts");
		expect(r.calls).toEqual([["opener", "openPath", { path: "/repo/main/src" }]]);
	} finally {
		r.restore();
	}
});

test("reveal at the worktree root opens the worktree itself", async () => {
	const r = rig();
	try {
		await r.actions.reveal("readme.md");
		expect(r.calls).toEqual([["opener", "openPath", { path: "/repo/main" }]]);
	} finally {
		r.restore();
	}
});

test("copy writes the row path with one note on success and one on refusal", async () => {
	const r = rig();
	try {
		await r.actions.copyPath("src/a.ts");
		expect(r.pasted).toEqual(["src/a.ts"]);
		expect(r.notes).toEqual(["Copied path src/a.ts."]);
	} finally {
		r.restore();
	}
	const failed = rig({ clipError: "denied" });
	try {
		await failed.actions.copyPath("src/a.ts");
		expect(failed.notes).toEqual(["Copy path failed: denied."]);
	} finally {
		failed.restore();
	}
});

test("download asks savePanel with the basename and writes the text to the chosen path", async () => {
	const r = rig();
	try {
		await r.actions.download("src/a.ts");
		expect(r.calls).toEqual([
			["app", "file.read", { id: "s1", path: "src/a.ts" }],
			["dialog", "savePanel", { suggestedName: "a.ts" }],
			["fs", "writeTextFile", { path: "/out/readme.md", contents: "hello\n" }],
		]);
		expect(r.notes).toEqual(["Downloaded a.ts to /out/readme.md."]);
	} finally {
		r.restore();
	}
});

test("a refused read writes one line and no savePanel call", async () => {
	const r = rig({ read: { ok: false, reason: '"a.ts" is not text.' } });
	try {
		await r.actions.download("src/a.ts");
		expect(r.warns).toEqual(['Download refused: "a.ts" is not text.']);
		expect(r.calls.filter(([ns, cmd]) => ns === "dialog" && cmd === "savePanel")).toEqual([]);
		expect(r.notes).toEqual([]);
	} finally {
		r.restore();
	}
	const thrown = rig({ read: (_args, options) => {
		options.onFailure("file.read refused: offline");
		return undefined;
	} });
	try {
		await thrown.actions.download("src/a.ts");
		expect(thrown.warns).toEqual(["file.read refused: offline"]);
		expect(thrown.calls.filter(([ns, cmd]) => ns === "dialog" && cmd === "savePanel")).toEqual([]);
	} finally {
		thrown.restore();
	}
});

test("a truncated read is one line and no savePanel call", async () => {
	const r = rig({ read: { path: "big.ts", text: "x", truncated: true } });
	try {
		await r.actions.download("big.ts");
		expect(r.warns).toEqual(["Download refused: big.ts is truncated."]);
		expect(r.calls.filter(([ns, cmd]) => ns === "dialog" && cmd === "savePanel")).toEqual([]);
	} finally {
		r.restore();
	}
});

test("right-click and the ⋯ button reach the same three actions", async () => {
	const r = rig();
	try {
		const row = make("li");
		mountRowActions(row, "src/a.ts", r.ctx, r.note, r.warn);
		const menu = find(r.body, "file-actions-menu");
		const items = menu.children[0].children.map(textOf);
		expect(items).toEqual(ACTIONS);
		expect(find(row, "file-more").getAttribute("aria-label")).toBe("Actions for src/a.ts");
		expect(menu.hidden).toBe(true);
		row.fire("contextmenu", { clientX: 40, clientY: 60 });
		expect(menu.hidden).toBe(false);
		expect(find(r.body, "file-action-anchor").style.left).toBe("40px");
		find(menu, "file-action-reveal").click();
		await Bun.sleep(0);
		expect(r.calls).toEqual([["opener", "openPath", { path: "/repo/main/src" }]]);
		expect(menu.hidden).toBe(true);
		find(row, "file-more").click();
		expect(menu.hidden).toBe(false);
	} finally {
		r.restore();
	}
});
