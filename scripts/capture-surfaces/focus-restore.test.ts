/** Observation-only: a differing frontmost is adopted, never activated. No OS calls in tests. */
import { readFileSync } from "node:fs";
import { expect, mock, test } from "bun:test";
import { createRestorer, type FocusIo, type Frontmost } from "./focus-restore.ts";

const OWNER: Frontmost = { name: "ghostty", bundleId: "com.mitchellh.ghostty" };
const HUMAN: Frontmost = { name: "Brave Browser", bundleId: "com.brave.Browser" };

function io(now: () => Frontmost | null) {
	const notes: string[] = [];
	const api: FocusIo = {
		frontmost: async () => now(),
		note: (line) => void notes.push(line),
	};
	return { api, notes };
}

test("owner already frontmost is a no-op: no log", async () => {
	const { api, notes } = io(() => OWNER);
	const restorer = createRestorer(OWNER, api);
	expect(await restorer.restore()).toBe(false);
	expect(notes).toEqual([]);
	expect(restorer.activations).toBe(0);
});

test("a differing frontmost is adopted with one observation line, no activation", async () => {
	const { api, notes } = io(() => HUMAN);
	const restorer = createRestorer(OWNER, api);
	expect(await restorer.restore()).toBe(false);
	expect(notes).toEqual(["frontmost now Brave Browser, this run activated nothing"]);
	expect(restorer.owner?.name).toBe("Brave Browser");
	expect(restorer.activations).toBe(0);
	expect(restorer.switches).toBe(1);
});

test("after adoption subsequent differing frontmosts are adopted", async () => {
	let now: Frontmost = HUMAN;
	const { api, notes } = io(() => now);
	const restorer = createRestorer(OWNER, api);
	expect(await restorer.restore()).toBe(false);
	notes.length = 0;
	for (let i = 0; i < 3; i += 1) expect(await restorer.restore()).toBe(false);
	expect(notes).toEqual([]);
	expect(restorer.activations).toBe(0);
	expect(restorer.restores).toBe(4);
});

test("an unreadable frontmost never logs", async () => {
	const { api, notes } = io(() => null);
	const restorer = createRestorer(OWNER, api);
	expect(await restorer.restore()).toBe(false);
	expect(notes).toEqual([]);
	expect(restorer.activations).toBe(0);
});

test("the shipped module has no activation or focus call", () => {
	const source = readFileSync(new URL("./focus-restore.ts", import.meta.url), "utf8");
	expect(source).not.toContain("open");
	expect(source).not.toContain("-a");
	expect(source).not.toContain("focus(");
});