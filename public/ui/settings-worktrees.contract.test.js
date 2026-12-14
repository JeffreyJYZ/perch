// The Worktrees card and `worktree.recent` read the same store by two paths: the page's
// state bus (fed by `session.list`) and the command's live list. Pin the invariant in one
// test so a card that stays empty while the command has entries cannot pass the suite.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { worktreeRecent } from "../../src/rpc/worktrees.ts";
import { resetDataDir, setDataDir } from "../../src/store/paths.ts";
import { list as listSessions } from "../../src/store/session.ts";
import { writeMeta } from "../../src/store/session-files.ts";
import { make } from "./test-dom.js";
import { mountWorktrees } from "./settings-worktrees.js";

const session = (id, worktree, at) => ({
	id,
	title: `${id} title`,
	worktree,
	model: "",
	createdAt: at,
	updatedAt: at,
	branch: "main",
});

let dir;
let savedDocument;
let savedWindow;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-worktree-pane-"));
	setDataDir(dir);
	savedDocument = globalThis.document;
	savedWindow = globalThis.window;
	globalThis.document = { createElement: make, activeElement: null };
	globalThis.window = { crust: { invoke: async () => ({ ok: true }) } };
});

afterEach(() => {
	globalThis.document = savedDocument;
	globalThis.window = savedWindow;
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function mountWith(list) {
	const state = {
		sessions: list,
		get(key) {
			if (key === "sessions") return state.sessions;
			if (key === "settings") return {};
			return undefined;
		},
	};
	const ctx = {
		state,
		invoke: async () => ({ ok: true }),
		command: async () => ({}),
	};
	const pane = mountWorktrees(ctx);
	const rows = () => pane.element.children.find((node) => node.className === "worktree-list").children;
	const empty = pane.element.children.find((node) => node.className === "settings-empty");
	return { pane, rows, empty, state };
}

function seedSessions() {
	writeMeta(session("s1", "/repo/main", 200));
	writeMeta(session("s2", "/repo/main", 100));
	writeMeta(session("s3", "/repo/wave", 50));
}

test("pane rows match the command's worktree entries from the same store", () => {
	seedSessions();
	const answer = worktreeRecent();
	expect(answer.ok).toBe(true);
	expect(answer.entries).toHaveLength(2);
	const h = mountWith(listSessions());
	h.pane.render();
	expect(h.rows()).toHaveLength(answer.entries.length);
	expect(h.empty.hidden).toBe(true);
});

test("a pane mounted empty draws rows when the session bus changes afterwards", () => {
	const h = mountWith([]);
	h.pane.render();
	expect(h.rows()).toHaveLength(0);
	seedSessions();
	const answer = worktreeRecent();
	expect(answer.entries.length).toBeGreaterThan(0);
	h.state.sessions = listSessions();
	h.pane.render();
	expect(h.rows()).toHaveLength(answer.entries.length);
	expect(h.empty.hidden).toBe(true);
});
