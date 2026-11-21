import { expect, test } from "bun:test";
import { PermissionGate } from "../permission.ts";
import type { ToolExecutor } from "../tools/types.ts";
import {
	makeApprovalRule,
	normalizePermissions,
	withApprovalRule,
	type ApprovalPermissions,
} from "./approvals.ts";
import { runToolCalls } from "./tools.ts";

const perms = (autoApprove: ApprovalPermissions["autoApprove"], alwaysAllowed: string[] = []) => ({
	autoApprove,
	alwaysAllowed,
});

// ---- the matrix, as a pure decision: true means "skip the question" ----

test("matrix: off asks for bash and write by default", () => {
	const rule = makeApprovalRule(perms("off"));
	expect(rule("bash")).toBe(false);
	expect(rule("write")).toBe(false);
});

test("matrix: readOnly lets read through and still asks for write", () => {
	const rule = makeApprovalRule(perms("readOnly"));
	expect(rule("read")).toBe(true);
	expect(rule("glob")).toBe(true);
	expect(rule("grep")).toBe(true);
	expect(rule("search")).toBe(true);
	expect(rule("fetch")).toBe(true);
	expect(rule("todo")).toBe(true);
	// approval matrix cell that proves readOnly still asks for write:
	expect(rule("write")).toBe(false);
});

test("matrix: all skips every card", () => {
	const rule = makeApprovalRule(perms("all"));
	expect(rule("bash")).toBe(true);
	expect(rule("write")).toBe(true);
	expect(rule("read")).toBe(true);
});

test("an always-allowed bash is approved even when the mode is off", () => {
	const rule = makeApprovalRule(perms("off", ["bash"]));
	expect(rule("bash")).toBe(true);
	expect(rule("write")).toBe(false);
});

// ---- bad input never crashes ----

test("a bad mode falls back to off with words", () => {
	const { permissions, notes } = normalizePermissions({ autoApprove: "yolo", alwaysAllowed: [] });
	expect(permissions.autoApprove).toBe("off");
	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain("using off");
});

test("unknown always-allowed names are ignored with one note each", () => {
	const { permissions, notes } = normalizePermissions({
		autoApprove: "all",
		alwaysAllowed: ["bash", "nope", " read ", "bash"],
	});
	expect(permissions.autoApprove).toBe("all");
	expect(permissions.alwaysAllowed).toEqual(["bash", "read"]);
	expect(notes).toHaveLength(1);
	expect(notes[0]).toContain("nope");
});

test("absent permissions are off with no notes", () => {
	const { permissions, notes } = normalizePermissions(undefined);
	expect(permissions).toEqual({ autoApprove: "off", alwaysAllowed: [] });
	expect(notes).toHaveLength(0);
});

// ---- enforced where the card is drawn ----

/** Force needsApproval true so the only thing that can suppress a card is the rule. */
async function cards(mode: ApprovalPermissions["autoApprove"], alwaysAllowed: string[], tool: string) {
	const drawn: string[] = [];
	let answer: (id: string, decision: "once") => boolean = () => false;
	const gate = new PermissionGate({
		emit(_session, input) {
			if (input.type === "permission") {
				drawn.push(input.request.tool);
				answer(input.request.id, "once");
			}
		},
	});
	answer = (id, decision) => gate.answer(id, decision);
	const tools = {
		specs: () => [],
		describe: (name: string) => ({ name, description: name, needsApproval: true }),
		call: async () => ({ output: "done" }),
	} as unknown as ToolExecutor;
	await runToolCalls({
		calls: [{ id: "c1", name: tool, args: "{}" }],
		tools,
		gate: withApprovalRule(gate, makeApprovalRule(perms(mode, alwaysAllowed))),
		session: "s",
		worktree: "/tmp/wt",
		signal: new AbortController().signal,
		bus: { emit() {} } as never,
		messages: [],
		mode: "build",
	});
	return drawn;
}

test("off still draws the bash card", async () => {
	expect(await cards("off", [], "bash")).toEqual(["bash"]);
});

test("readOnly draws no card for read but still draws one for write", async () => {
	expect(await cards("readOnly", [], "read")).toEqual([]);
	expect(await cards("readOnly", [], "write")).toEqual(["write"]);
});

test("all skips the bash card", async () => {
	expect(await cards("all", [], "bash")).toEqual([]);
});

test("always-allowed bash skips the card under off", async () => {
	expect(await cards("off", ["bash"], "bash")).toEqual([]);
});

test("a bad mode still draws the card, like off", async () => {
	const { permissions } = normalizePermissions({ autoApprove: "yolo", alwaysAllowed: [] });
	expect(await cards(permissions.autoApprove, permissions.alwaysAllowed, "bash")).toEqual(["bash"]);
});
