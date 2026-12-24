import { afterEach, beforeEach, expect, test } from "bun:test";
import type { AgentEvent, Poll } from "../protocol.ts";
import { AgentLoop } from "./loop.ts";
import { SessionBus } from "./loop/events.ts";
import { streamChat } from "./provider.ts";
import { capture, sse, WIRE } from "./provider/testing.ts";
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

const realFetch = globalThis.fetch;
let fake: ReturnType<typeof capture>;
beforeEach(() => {
	fake = capture();
});
afterEach(() => {
	fake.restore(realFetch);
});

async function turn(headers?: Record<string, string>): Promise<AgentEvent[]> {
	fake.install(async (url) =>
		url.includes("/models")
			? Response.json({ data: [] })
			: sse(['data: {"choices":[]}', "[DONE]"], headers ? { headers } : {}),
	);
	const bus = new SessionBus(new Store());
	const loop = new AgentLoop({
		bus,
		gate: new PermissionGate(bus),
		tools: new ToolRegistry(),
		stream: streamChat,
		wire: () => WIRE,
	});
	loop.prompt({ session: "s", text: "hi", worktree: "/tmp/wt", items: [] });
	for (let i = 0; i < 100 && loop.running("s"); i++) await Bun.sleep(1);
	return bus.since("s", 0).events;
}

test("one response with both pairs produces exactly one limit event with the parsed numbers", async () => {
	const events = await turn({
		"x-ratelimit-remaining-requests": "120",
		"x-ratelimit-limit-requests": "200",
		"x-ratelimit-remaining-tokens": "40200",
		"x-ratelimit-limit-tokens": "1000000",
	});
	const limits = events.filter((event) => event.type === "limit");
	expect(limits).toHaveLength(1);
	expect(limits[0]).toMatchObject({
		type: "limit",
		source: "headers",
		remainingRequests: 120,
		limitRequests: 200,
		remainingTokens: 40200,
		limitTokens: 1000000,
	});
	expect(Object.keys(limits[0]!)).toEqual([
		"type", "source", "remainingRequests", "limitRequests",
		"remainingTokens", "limitTokens", "seq", "at",
	]);
	expect(Number.isFinite(limits[0]!.seq)).toBe(true);
	expect(Number.isFinite(limits[0]!.at)).toBe(true);
});

test("a response with no rate-limit headers emits no event", async () => {
	const events = await turn();
	expect(events.filter((event) => event.type === "limit")).toHaveLength(0);
});
