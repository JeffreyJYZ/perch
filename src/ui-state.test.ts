/** Mailbox semantics: FIFO, take-once, a full queue drops the oldest with one warn. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "./store/paths.ts";
import { save } from "./store/settings.ts";
import {
	Action,
	clear,
	MAX_PENDING,
	peek,
	push,
	setUiStateWarn,
	take,
	uiState,
} from "./ui-state.ts";

let dir: string;
let warnings: string[];

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-uistate-"));
	setDataDir(dir);
	clear();
	warnings = [];
	setUiStateWarn((line) => warnings.push(line));
});
afterEach(() => {
	setUiStateWarn((line) => console.warn(line));
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("take returns pending actions in order and leaves the queue empty", () => {
	const first = push("settings.open");
	const second = push("search.open", { query: "foo" });
	expect(peek().map((item) => item.action)).toEqual(["settings.open", "search.open"]);
	expect(second.args).toEqual({ query: "foo" });
	expect(second.id).not.toBe(first.id);
	expect(take()).toEqual([first, second]);
	expect(peek()).toEqual([]);
	expect(take()).toEqual([]); // a duplicate tick sees nothing
});

test("a full queue drops the oldest once and warns once", () => {
	for (let i = 0; i < MAX_PENDING + 1; i++) push("search.open", { n: i });
	expect(warnings).toHaveLength(1);
	expect(warnings[0]).toContain("dropped oldest");
	const pending: Action[] = take();
	expect(pending).toHaveLength(MAX_PENDING);
	expect(pending[0]?.args).toEqual({ n: 1 });
	expect(pending[MAX_PENDING - 1]?.args).toEqual({ n: MAX_PENDING });
});

test("ui.state reads the store and takes pending once", () => {
	save({ theme: "light", fontSize: 18 });
	push("settings.open");
	const answer = uiState();
	expect(answer.theme).toBe("light");
	expect(answer.fontSize).toBe(18);
	expect(answer.pending.map((item) => item.action)).toEqual(["settings.open"]);
	expect(uiState().pending).toEqual([]);
	expect(peek()).toEqual([]);
});
