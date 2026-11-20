// One recorder, one cursor, memory only. No DOM, no bridge, no app launch.
import { expect, test } from "bun:test";
import { createHistory, HISTORY_LIMIT } from "./history.js";

function walk(ids) {
	const history = createHistory();
	for (const id of ids) history.record(id);
	return history;
}

test("back twice gives the two previous sessions then forward returns", () => {
	const history = walk(["a", "b", "c"]);
	expect(history.back()).toBe("b");
	expect(history.back()).toBe("a");
	expect(history.forward()).toBe("b");
});

test("opening a new session after going back drops the forward entries", () => {
	const history = walk(["a", "b", "c"]);
	expect(history.back()).toBe("b");
	history.record("d");
	expect(history.entries).toEqual(["a", "b", "d"]);
	expect(history.index).toBe(2);
	expect(history.forward()).toBeNull();
});

test("repeated opens of the same session do not stack", () => {
	const history = walk(["a", "b", "b", "b"]);
	expect(history.entries).toEqual(["a", "b"]);
	expect(history.back()).toBe("a");
});

test("the stack holds 20 entries and forgets the oldest", () => {
	const ids = Array.from({ length: HISTORY_LIMIT + 3 }, (_, i) => `s${i}`);
	const history = walk(ids);
	expect(history.entries.length).toBe(HISTORY_LIMIT);
	expect(history.entries[0]).toBe("s3");
	expect(history.entries.at(-1)).toBe(`s${HISTORY_LIMIT + 2}`);
});

test("back at the first and forward at the last answer null", () => {
	const history = walk(["a"]);
	expect(history.back()).toBeNull();
	expect(history.forward()).toBeNull();
	history.record("b");
	expect(history.forward()).toBeNull();
	expect(history.back()).toBe("a");
	expect(history.back()).toBeNull();
});

test("clear empties the stack for a fresh window", () => {
	const history = walk(["a", "b"]);
	history.clear();
	expect(history.entries).toEqual([]);
	expect(history.index).toBe(-1);
});
