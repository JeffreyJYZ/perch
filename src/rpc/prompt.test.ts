// `@session:<id>` tokens resolve at send time; unknown ids vanish, the typed text does not change.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentLoop, PromptArgs } from "../agent/loop.ts";
import type { SessionBus } from "../agent/loop/events.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { create } from "../store/session.ts";
import { promptCommand, referencesFrom } from "./prompt.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-promptref-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("referencesFrom resolves known ids once and skips unknown ones", () => {
	const a = create("/work/a", "Alpha").id;
	const b = create("/work/b", "Beta").id;
	const text = `check @session:${a} then @session:${b} and @session:${a} plus @session:missing`;
	expect(referencesFrom(text)).toEqual([
		{ id: a, title: "Alpha", worktree: "/work/a" },
		{ id: b, title: "Beta", worktree: "/work/b" },
	]);
});

test("referencesFrom returns nothing for plain text", () => {
	expect(referencesFrom("just a normal prompt")).toEqual([]);
});

test("promptCommand passes references to the loop but keeps the exact typed text", async () => {
	const other = create("/work/other", "Other").id;
	const id = create(dir, "chat").id;
	let captured: PromptArgs | undefined;
	const loop = {
		prompt(call: PromptArgs) {
			captured = call;
			return { ok: true, queued: false };
		},
	} as unknown as AgentLoop;
	const bus = { emit() {} } as unknown as SessionBus;
	const text = `look at @session:${other} please`;
	expect(await promptCommand({ id, text }, { bus, loop })).toBe(true);
	expect(captured?.text).toBe(text);
	expect(captured?.references).toEqual([
		{ id: other, title: "Other", worktree: "/work/other" },
	]);
	expect(captured?.references).toBeDefined();
});

test("promptCommand sends no references when the text has none", async () => {
	const id = create(dir, "plain").id;
	let captured: PromptArgs | undefined;
	const loop = {
		prompt(call: PromptArgs) {
			captured = call;
			return { ok: true, queued: false };
		},
	} as unknown as AgentLoop;
	const bus = { emit() {} } as unknown as SessionBus;
	await promptCommand({ id, text: "plain prompt" }, { bus, loop });
	expect(captured?.references).toBeUndefined();
});
