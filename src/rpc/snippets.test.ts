// snippets.* through the page command handlers. Injected dir; no bridge, no app.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COMMANDS } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { SNIPPET_TEXT_LIMIT } from "../store/snippets.ts";
import { snippetsCommands } from "./snippets.ts";

const list = snippetsCommands["snippets.list"];
const save = snippetsCommands["snippets.save"];
const remove = snippetsCommands["snippets.remove"];

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-snippet-rpc-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("every snippets command is in the page's single COMMANDS list", () => {
	for (const name of Object.keys(snippetsCommands)) {
		expect(COMMANDS as readonly string[], `${name} is not in COMMANDS`).toContain(name);
	}
});

test("save/list/remove answer only ok and snippets, never the raw file", () => {
	expect(save({ name: "standup", text: "What did you ship?" })).toEqual({
		ok: true,
		snippets: [{ name: "standup", text: "What did you ship?", at: expect.any(Number) }],
	});
	expect(list().snippets[0]?.name).toBe("standup");
	const answer = save({ name: "standup", text: "What is next?" });
	expect(answer.replaced).toBe(true);
	expect(answer.snippets[0]?.text).toBe("What is next?");
	expect(remove({ name: "standup" })).toEqual({ ok: true, snippets: [] });
});

test("the store's refusals reach the page verbatim", () => {
	expect(() => save({ name: "", text: "x" })).toThrow("snippets.save needs a name");
	expect(() => save({ name: "x", text: "" })).toThrow("snippets.save needs text");
	expect(() => save({ name: "x", text: "y".repeat(SNIPPET_TEXT_LIMIT + 1) })).toThrow(
		"snippet text is capped at",
	);
});
