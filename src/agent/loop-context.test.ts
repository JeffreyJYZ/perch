// The capture hooks the real send, not a reconstructed transcript: a goal line must
// appear in `system`, message roles keep their order, and the wire never leaks in.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent } from "../protocol.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { set as setGoal } from "../store/goal.ts";
import { create as createSession } from "../store/session.ts";
import { sessionContext } from "../rpc/session-context.ts";
import { AgentLoop } from "./loop.ts";
import { SessionBus } from "./loop/events.ts";
import type { Stream } from "./loop/round.ts";
import { PermissionGate } from "./permission.ts";
import { ToolRegistry } from "./tools/registry.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-context-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function seat() {
	const logs = new Map<string, AgentEvent[]>();
	const store = {
		append(id: string, event: AgentEvent) {
			logs.set(id, [...(logs.get(id) ?? []), event]);
		},
		since(id: string, cursor: number) {
			const log = logs.get(id) ?? [];
			return {
				cursor: Math.max(cursor, log.at(-1)?.seq ?? 0),
				events: log.filter((event) => event.seq > cursor),
			};
		},
	};
	const bus = new SessionBus(store);
	return { bus, gate: new PermissionGate(bus), tools: new ToolRegistry() };
}

async function run(session: string, text: string, wireKey: string): Promise<void> {
	const { bus, gate, tools } = seat();
	let arrived!: () => void;
	const called = new Promise<void>((resolve) => { arrived = resolve; });
	const stream: Stream = async function* () {
		arrived();
		yield { type: "text", text: "ok" };
		yield { type: "done" };
	};
	const loop = new AgentLoop({
		bus, gate, tools, stream,
		wire: () => ({ baseUrl: "https://example.test/v1", apiKey: wireKey, model: "m" }),
	});
	loop.prompt({ session, text, worktree: "/tmp/wt", items: [] });
	await called;
}

test("a goal turn records the goal line in system and the exact message roles in order", async () => {
	const session = createSession("/tmp/wt", "context").id;
	setGoal(session, " ship that thing ");
	await run(session, "go", "sk-UNUSED");
	const answer = sessionContext(session);
	expect(answer.ok).toBe(true);
	expect(answer.system).toEqual(["Session goal: ship that thing"]);
	expect(answer.messages).toEqual([{ role: "user", text: "go" }]);
});

test("the captured request holds no API key, base URL, model or header", async () => {
	const session = createSession("/tmp/wt", "context").id;
	await run(session, "go", "sk-SUPER-SECRET-KEY");
	const json = JSON.stringify(sessionContext(session));
	for (const leaked of ["sk-SUPER-SECRET-KEY", "example.test", "Authorization", '"model"']) {
		expect(json).not.toContain(leaked);
	}
	expect(sessionContext("unknown")).toEqual({ ok: true, system: [], messages: [] });
});
