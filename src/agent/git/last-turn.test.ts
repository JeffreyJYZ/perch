import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Item } from "../../protocol.ts";
import { writtenPaths } from "./last-turn.ts";

const dir = mkdtempSync(join(tmpdir(), "perch-lastturn-"));
const assistant = (text: string): Item => ({ kind: "assistant", text });
const tool = (
	name: string,
	target: string,
	status: "running" | "ok" | "failed" | "refused" = "ok",
): Item => ({ kind: "tool", id: `${name}:${target}:${status}`, name, status, output: "{}", target });

test("takes only successful writers between the last two assistant endings", () => {
	const items: Item[] = [
		assistant("older turn"),
		tool("write", "previous.txt"),
		assistant("previous ending"),
		tool("write", "a.txt"),
		tool("edit", "b.txt"),
		tool("patch", "c.txt"),
		tool("bash", "echo hi"),
		tool("write", "running.txt", "running"),
		tool("write", "failed.txt", "failed"),
		tool("write", "refused.txt", "refused"),
		assistant("last ending"),
		tool("write", "after.txt"),
	];
	expect(writtenPaths(dir, items)).toEqual(["a.txt", "b.txt", "c.txt"]);
});

test("dedupes repeated writes and normalizes an absolute target", () => {
	const items: Item[] = [
		assistant("one"),
		tool("write", "a.txt"),
		tool("edit", join(dir, "a.txt")),
		assistant("two"),
	];
	expect(writtenPaths(dir, items)).toEqual(["a.txt"]);
});

test("an unbracketed turn has no restore set", () => {
	expect(writtenPaths(dir, [tool("write", "a.txt"), assistant("only ending")])).toEqual([]);
	expect(writtenPaths(dir, [tool("write", "a.txt")])).toEqual([]);
	expect(writtenPaths(dir, [])).toEqual([]);
});

test("skips a target that resolves outside the worktree", () => {
	const items: Item[] = [assistant("one"), tool("write", "../escape.txt"), assistant("two")];
	expect(writtenPaths(dir, items)).toEqual([]);
});
