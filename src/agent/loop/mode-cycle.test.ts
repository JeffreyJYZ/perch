// A mid-turn cycle is allowed and reaches the next round's tool calls; the call already
// in flight keeps the mode its round read. No cancel path is involved.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { AgentEvent, Poll } from "../../protocol.ts";
import type { McpHost } from "../mcp/host.ts";
import { PermissionGate } from "../permission.ts";
import { ToolRegistry } from "../tools/registry.ts";
import { AgentLoop } from "../loop.ts";
import { SessionBus } from "./events.ts";
import { registerCommands } from "../../rpc.ts";
import { read } from "../../store/settings.ts";
import { resetDataDir, setDataDir } from "../../store/paths.ts";
import type { Stream } from "./round.ts";

class Store {
	readonly logs = new Map<string, AgentEvent[]>();
	append(id: string, event: AgentEvent): void {
		const log = this.logs.get(id) ?? [];
		log.push({ ...event, seq: log.length + 1 });
		this.logs.set(id, log);
	}
	since(id: string, cursor: number): Poll {
		const log = this.logs.get(id) ?? [];
		return { cursor: Math.max(cursor, log.at(-1)?.seq ?? 0), events: log.filter((e) => e.seq > cursor) };
	}
}

const waitFor = async (check: () => boolean): Promise<void> => {
	for (let i = 0; i < 200 && !check(); i++) await Bun.sleep(1);
};

let data: string;
beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-cycle-turn-"));
	setDataDir(data);
});
afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

test("cycling inside a running turn leaves it running and changes the next tool call", async () => {
	const savedFetch = globalThis.fetch;
	globalThis.fetch = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
	try {
		const bus = new SessionBus(new Store());
		const tools = new ToolRegistry();
		let round = 0;
		const ran: string[] = [];
		let runningWhenCycled = false;
		let onFirstCall: () => void = () => {};
		tools.register({
			name: "write",
			description: "write a file",
			execute: () => {
				ran.push("write");
				onFirstCall();
				return { output: "done" };
			},
		});
		const stream: Stream = async function* () {
			round += 1;
			if (round <= 2) {
				yield { type: "tool_calls", calls: [{ id: `c${round}`, name: "write", args: "{}" }] };
				yield { type: "done" };
				return;
			}
			yield { type: "done" };
		};
		const loop = new AgentLoop({
			bus,
			gate: new PermissionGate(bus),
			tools,
			stream,
			wire: () => ({ baseUrl: "http://127.0.0.1:1/v1", apiKey: "k", model: "m" }),
		});
		const app = {
			command() {},
			on() {},
			invoke: async () => undefined,
			quit() {},
			run: async () => {},
		} as unknown as App;
		const mcp = { reconcile: async () => {}, close() {} } as unknown as McpHost;
		const { dispatch } = registerCommands({ app, mcp, loop });
		onFirstCall = () => {
			runningWhenCycled = loop.running("s");
			void dispatch("mode.cycle");
		};
		loop.prompt({ session: "s", text: "write twice", worktree: "/tmp/wt", items: [] });
		await waitFor(() => !loop.running("s"));
		const cards = bus.since("s", 0).events.flatMap((event) =>
			event.type === "item" && event.item.kind === "tool" ? [event.item] : [],
		);
		expect(cards.map((card) => card.status)).toEqual(["running", "ok", "running", "refused"]);
		expect(ran).toEqual(["write"]); // the in-flight call ran, the next round refused
		expect(runningWhenCycled).toBe(true);
		expect(read().mode).toBe("plan");
		expect(bus.since("s", 0).events.filter((event) => event.type === "note" && event.text === "turn cancelled")).toEqual([]);
	} finally {
		globalThis.fetch = savedFetch;
	}
});
