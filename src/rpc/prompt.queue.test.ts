/** Wave 45 queue lane: the rpc command routes each op and lets refusals propagate. */
import { expect, test } from "bun:test";
import type { AgentLoop } from "../agent/loop.ts";
import type { SessionBus } from "../agent/loop/events.ts";
import { queueCommand } from "./prompt.ts";

function fakeLoop() {
	const calls: [string, ...unknown[]][] = [];
	const loop = {
		queueItems(...args: unknown[]) {
			calls.push(["items", ...args]);
			return [{ text: "a" }];
		},
		queueRemove(...args: unknown[]) {
			calls.push(["remove", ...args]);
			return [{ text: "b" }];
		},
		queueMove(...args: unknown[]) {
			calls.push(["move", ...args]);
			if (args[1] === 9) throw new Error("queue.move needs two in-range indexes");
			return [{ text: "c" }];
		},
		queueSteer(...args: unknown[]) {
			calls.push(["steer", ...args]);
			if (args[1] === 9) throw new Error("queue.steer needs a queued prompt");
			return [{ text: "d" }];
		},
	} as unknown as AgentLoop;
	const deps = { bus: {} as SessionBus, loop };
	return { deps, calls };
}

test("queue routes move and steer with their indexes and answers the redrawn items", () => {
	const { deps, calls } = fakeLoop();
	expect(queueCommand({ id: "s1", op: "move", from: 0, to: 2 }, deps)).toEqual({
		ok: true,
		items: [{ text: "c" }],
	});
	expect(queueCommand({ id: "s1", op: "steer", at: 1 }, deps)).toEqual({
		ok: true,
		items: [{ text: "d" }],
	});
	expect(calls).toEqual([
		["move", "s1", 0, 2],
		["steer", "s1", 1],
	]);
});

test("queue still lists and removes, and an unknown op falls back to list", () => {
	const { deps, calls } = fakeLoop();
	expect(queueCommand({ id: "s1" }, deps)).toEqual({ ok: true, items: [{ text: "a" }] });
	expect(queueCommand({ id: "s1", op: "other" }, deps)).toEqual({ ok: true, items: [{ text: "a" }] });
	expect(queueCommand({ id: "s1", op: "remove", at: 0 }, deps)).toEqual({
		ok: true,
		items: [{ text: "b" }],
	});
	expect(calls).toEqual([
		["items", "s1"],
		["items", "s1"],
		["remove", "s1", 0],
	]);
});

test("a refused move or steer throws the backend sentence unchanged", () => {
	const { deps } = fakeLoop();
	expect(() => queueCommand({ id: "s1", op: "move", from: 9, to: 0 }, deps)).toThrow(
		"queue.move needs two in-range indexes",
	);
	expect(() => queueCommand({ id: "s1", op: "steer", at: 9 }, deps)).toThrow(
		"queue.steer needs a queued prompt",
	);
});
