/** Focus gate: owner switches pass, unexplained transitions fail. Fake IO only, no OS calls. */
import { expect, mock, test } from "bun:test";
import { classifyFocus } from "./focus-classify.ts";
import { createRestorer, type FocusIo, type Frontmost } from "./focus-restore.ts";

const OWNER: Frontmost = { name: "ghostty", bundleId: "com.mitchellh.ghostty" };
const HUMAN: Frontmost = { name: "quarry", bundleId: "com.example.quarry" };
const A = "ASN:0x0-0x6568562:";
const B = "ASN:0x0-0x27a87a6:";

function fakeIo(now: Frontmost): FocusIo {
	return {
		frontmost: async () => now,
		focus: mock(async () => true),
		note: () => {},
	};
}

test("an owner switch keeps the exit at zero and names the new owner", async () => {
	const restorer = createRestorer(OWNER, fakeIo(HUMAN));
	expect(await restorer.restore()).toBe(false);
	expect(restorer.switches).toBe(1);
	expect(restorer.lastSwitchedTo).toBe("quarry");
	expect(classifyFocus(A, B, restorer.switches, restorer.lastSwitchedTo)).toEqual({
		line: "focus switched by owner (quarry)",
		failed: false,
	});
});

test("a probe-caused transition fails with both tokens", () => {
	expect(classifyFocus(A, B, 0, undefined)).toEqual({
		line: `focus changed: ${A} -> ${B}`,
		failed: true,
	});
});

test("an unchanged frontmost is reported as unchanged", () => {
	expect(classifyFocus(A, A, 0, undefined)).toEqual({
		line: "focus unchanged",
		failed: false,
	});
});

test("an owner switch with no net token change is still unchanged", () => {
	expect(classifyFocus(A, A, 2, "quarry")).toEqual({
		line: "focus unchanged",
		failed: false,
	});
});
