/** commands.search reads the one protocol list; descriptions are verbatim doc prose. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { COMMANDS } from "../protocol.ts";
import { DESCRIPTIONS, SEARCH_CAP, searchCommands } from "./commands-search.ts";
import { extraCommands } from "./extra.ts";

function harness() {
	const mcp = { async reconcile() {} };
	const loop = { running: () => false, queueItems: () => [] };
	return extraCommands(loop as never, () => ({ baseUrl: "", apiKey: "", model: "" }), mcp as never);
}

test("commands.search is a page command with a handler", () => {
	expect(COMMANDS).toContain("commands.search");
	expect(typeof harness()["commands.search"]).toBe("function");
});

test("a substring query finds the protocol name through the handler", () => {
	const answer = harness()["commands.search"]({ query: "sess" }) as {
		ok: boolean;
		commands: { name: string }[];
	};
	expect(answer.ok).toBe(true);
	expect(answer.commands.map((hit) => hit.name)).toContain("session.new");
});

test("case is ignored and an empty query keeps declaration order", () => {
	expect(searchCommands("SESS").commands.map((hit) => hit.name)).toEqual(
		searchCommands("sess").commands.map((hit) => hit.name),
	);
	const empty = searchCommands("").commands;
	expect(empty).toHaveLength(SEARCH_CAP);
	expect(empty.map((hit) => hit.name)).toEqual(COMMANDS.slice(0, SEARCH_CAP));
});

test("a match-heavy query is sorted and capped at twenty", () => {
	const names = searchCommands("s").commands.map((hit) => hit.name);
	expect(names).toHaveLength(SEARCH_CAP);
	expect(names).toEqual([...names].sort());
	for (const name of names) expect(name).toContain("s");
});

test("a no-match query answers ok with an empty list", () => {
	expect(searchCommands("zzzzzzzz")).toEqual({ ok: true, commands: [] });
});

test("descriptions are verbatim slices of the protocol doc block", () => {
	const source = readFileSync(new URL("../protocol/commands.ts", import.meta.url), "utf8");
	const doc = source.slice(source.indexOf("/**"), source.indexOf("*/"));
	const flat = doc.replace(/\n\s*\*\s?/g, " ").replace(/\s+/g, " ");
	const keys = Object.keys(DESCRIPTIONS);
	expect(keys.length).toBeGreaterThan(0);
	for (const name of keys) {
		expect(COMMANDS as readonly string[], `${name} describes a name outside the protocol`).toContain(name);
		expect(flat, `${name}'s description is not verbatim doc prose`).toContain(DESCRIPTIONS[name]);
	}
	// A name with no prose in the block gets no invented description.
	expect(searchCommands("session.list").commands[0]).toEqual({ name: "session.list" });
});
