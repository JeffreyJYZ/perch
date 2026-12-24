/** Wave 52 queue lane: the rpc command routes restore and lets its refusal propagate. */
import { expect, test } from "bun:test";
import type { AgentLoop } from "../agent/loop.ts";
import type { SessionBus } from "../agent/loop/events.ts";
import { queueCommand } from "./prompt.ts";

function fakeLoop() {
	const calls: unknown[][] = [];
	const loop = {
		queueRestore(...args: unknown[]) {
			calls.push(["restore", ...args]);
			if (typeof args[2] !== "string" || args[2] === "") {
				throw new Error("queue.restore needs the prompt text");
			}
			return [{ text: "a" }, { text: args[2] }, { text: "c" }];
		},
	} as unknown as AgentLoop;
	return { deps: { bus: {} as SessionBus, loop }, calls };
}

test("queue routes restore with the index, text and delivery and answers the redrawn items", () => {
	const { deps, calls } = fakeLoop();
	expect(
		queueCommand({ id: "s1", op: "restore", at: 1, text: "b", delivery: "queue" }, deps),
	).toEqual({
		ok: true,
		items: [{ text: "a" }, { text: "b" }, { text: "c" }],
	});
	expect(calls).toEqual([["restore", "s1", 1, "b", "queue"]]);
});

test("a refused restore throws the backend sentence unchanged", () => {
	const { deps } = fakeLoop();
	expect(() => queueCommand({ id: "s1", op: "restore", at: 1, text: "" }, deps)).toThrow(
		"queue.restore needs the prompt text",
	);
	expect(() => queueCommand({ id: "s1", op: "restore", at: 1 }, deps)).toThrow(
		"queue.restore needs the prompt text",
	);
});
