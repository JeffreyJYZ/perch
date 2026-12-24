import { expect, test } from "bun:test";
import type { AgentEvent, Poll } from "../protocol.ts";
import { AgentLoop } from "./loop.ts";
import { SessionBus } from "./loop/events.ts";
import type { Stream } from "./loop/round.ts";
import { PermissionGate } from "./permission.ts";
import { ToolRegistry } from "./tools/registry.ts";

class Store {
	readonly logs = new Map<string, AgentEvent[]>();

	append(id: string, event: AgentEvent): void {
		const log = this.logs.get(id) ?? [];
		log.push({ ...event, seq: log.length + 1 });
		this.logs.set(id, log);
	}

	since(id: string, cursor: number): Poll {
		const log = this.logs.get(id) ?? [];
		return {
			cursor: Math.max(cursor, log.at(-1)?.seq ?? 0),
			events: log.filter((event) => event.seq > cursor),
		};
	}
}

async function waitFor(check: () => boolean, ms = 5000): Promise<void> {
	const deadline = Date.now() + ms;
	while (!check() && Date.now() < deadline) await Bun.sleep(1);
	if (!check()) throw new Error(`waitFor timed out after ${ms}ms`);
}

test("cancel ends a running turn once, emits idle plus a note, and rejects its approval", async () => {
	const store = new Store();
	const bus = new SessionBus(store);
	const gate = new PermissionGate(bus);
	const tools = new ToolRegistry().register({
		name: "write",
		description: "write a file",
		needsApproval: true,
		execute: () => ({ output: "written" }),
	});
	let requests = 0;
	const stream: Stream = async function* () {
		requests++;
		yield { type: "tool_calls", calls: [{ id: "c1", name: "write", args: "{}" }] };
		yield { type: "done" };
	};
	const loop = new AgentLoop({
		bus,
		gate,
		tools,
		stream,
		wire: () => ({ baseUrl: "https://example.test/v1", apiKey: "secret", model: "m" }),
	});
	loop.prompt({ session: "s", text: "write it", worktree: "/tmp/wt", items: [] });
	await waitFor(() => bus.since("s", 0).events.some((event) => event.type === "permission"));
	expect(loop.running("s")).toBe(true);
	loop.cancel("s");
	await waitFor(() => !loop.running("s"));
	const events = bus.since("s", 0).events;
	expect(events.filter((event) => event.type === "status" && event.turn === "idle")).toHaveLength(1);
	expect(events.some((event) => event.type === "note" && event.text === "turn cancelled")).toBe(true);
	expect(events.some((event) => event.type === "permission-resolved" && event.decision === "reject")).toBe(true);
	expect(requests).toBe(1);
});

test("cancel with no turn reports idle and says nothing is running", () => {
	const bus = new SessionBus(new Store());
	const gate = new PermissionGate(bus);
	const loop = new AgentLoop({
		bus,
		gate,
		tools: new ToolRegistry(),
		stream: async function* () {},
		wire: () => ({ baseUrl: "", apiKey: "", model: "" }),
	});
	loop.cancel("empty");
	const events = bus.since("empty", 0).events;
	expect(events.map((event) => event.type)).toEqual(["status", "note"]);
});
