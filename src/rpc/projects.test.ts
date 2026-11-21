// The two page commands, exercised through the same handler map rpc.ts registers.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMMANDS } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { create as createSession } from "../store/session.ts";
import { extraCommands } from "./extra.ts";

let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-rpc-projects-"));
	setDataDir(dir);
});

afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function handlers() {
	return extraCommands(
		{ running: () => false, queueItems: () => [] } as never,
		() => ({ baseUrl: "", apiKey: "", model: "" }),
		{ reconcile: async () => {} } as never,
	);
}

test("both project commands are part of the page contract", () => {
	expect(COMMANDS).toContain("projects.list");
	expect(COMMANDS).toContain("projects.save");
});

test("projects.list answers an empty map before anything is saved", () => {
	expect(handlers()["projects.list"]({})).toEqual({ ok: true, projects: {} });
});

test("projects.save persists the name and the dot token, then list reads them back", () => {
	createSession("/repo/alpha", "Alpha");
	const commands = handlers();
	expect(commands["projects.save"]({ worktree: "/repo/alpha", name: "My project", color: "blue" })).toEqual({
		ok: true,
		projects: { "/repo/alpha": { name: "My project", color: "blue" } },
	});
	expect(commands["projects.list"]({})).toEqual({
		ok: true,
		projects: { "/repo/alpha": { name: "My project", color: "blue" } },
	});
});

test("projects.save refuses a worktree the session list does not know", () => {
	expect(() => handlers()["projects.save"]({ worktree: "/repo/unknown", name: "Nope" })).toThrow(
		"projects.save needs a known worktree",
	);
});
