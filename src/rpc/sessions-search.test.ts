import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent, Item, SessionMeta } from "../protocol.ts";
import { COMMANDS } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { appendLine, ensureLog, writeMeta } from "../store/session-files.ts";
import { searchSessions, SESSION_SEARCH_CAP, sessionSearchCommand } from "./sessions-search.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-search-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function seed(id: string, title: string, items: Item[]): void {
	const meta: SessionMeta = {
		id,
		title,
		worktree: `/tmp/${id}`,
		model: "v/m",
		createdAt: 1000,
		updatedAt: 9000,
	};
	writeMeta(meta);
	ensureLog(id);
	for (const [i, item] of items.entries()) {
		const event: AgentEvent = { seq: i + 1, at: 1000 + i, type: "item", item };
		appendLine(id, event);
	}
}

const user = (text: string): Item => ({ kind: "user", text });
const assistant = (text: string): Item => ({ kind: "assistant", text });

function twoSessions(): void {
	seed("s1", "First session", [user("alpha only"), assistant("nothing here")]);
	seed("s2", "Needle in the title", [
		user("find the needle phrase"),
		assistant("the needle answer"),
		{ kind: "note", text: "a needle note" },
	]);
}

test("sessions.search is a page command with a handler", () => {
	expect(COMMANDS).toContain("sessions.search");
	expect(sessionSearchCommand({ query: "needle" }).ok).toBe(true);
});

test("a two-session fixture finds the phrase in the second and not the first", () => {
	twoSessions();
	const answer = searchSessions("needle");
	expect(answer.hits.some((hit) => hit.id === "s2")).toBe(true);
	expect(answer.hits.some((hit) => hit.id === "s1")).toBe(false);
	expect(answer.hits.map((hit) => hit.source)).toEqual(
		expect.arrayContaining(["title", "user", "assistant", "note"]),
	);
});

test("each hit carries the session id, title, worktree, timestamp and highlight position", () => {
	twoSessions();
	const hit = searchSessions("needle").hits.find((entry) => entry.source === "assistant");
	expect(hit).toBeDefined();
	expect(hit!.id).toBe("s2");
	expect(hit!.title).toBe("Needle in the title");
	expect(hit!.worktree).toBe("/tmp/s2");
	expect(hit!.at).toBe(1001);
	expect(hit!.line.slice(hit!.start, hit!.start + 6).toLowerCase()).toBe("needle");
});

test("the answer caps at the named constant and reports the remainder as more", () => {
	const items = Array.from({ length: SESSION_SEARCH_CAP + 5 }, (_, i) => user(`needle ${i}`));
	seed("many", "Many hits", items);
	const answer = searchSessions("needle");
	expect(answer.hits).toHaveLength(SESSION_SEARCH_CAP);
	expect(answer.total).toBe(SESSION_SEARCH_CAP + 5);
	expect(answer.more).toBe(5);
});

test("tool payloads and reasoning are skipped unless the flags ask for them", () => {
	seed("mixed", "Mixed", [
		user("needle question"),
		{ kind: "tool", id: "t1", name: "search", status: "ok", output: "needle payload" },
		{ kind: "reasoning", text: "needle thinking" },
	]);
	const sources = searchSessions("needle").hits.map((hit) => hit.source);
	expect(sources).not.toContain("tool");
	expect(sources).not.toContain("reasoning");
	const included = searchSessions("needle", { includeTool: true, includeReasoning: true }).hits.map(
		(hit) => hit.source,
	);
	expect(included).toContain("tool");
	expect(included).toContain("reasoning");
});

test("a query with no matches answers ok with empty hits and no remainder", () => {
	twoSessions();
	expect(searchSessions("zzzzzzzz")).toEqual({ ok: true, hits: [], total: 0, more: 0 });
	expect(searchSessions("")).toEqual({ ok: true, hits: [], total: 0, more: 0 });
});
