/** Guards the hollow-registry failure: built-ins must reach the loop's first request body. */
import { expect, test } from "bun:test";
import type { AgentEvent, Poll } from "../protocol.ts";
import { AgentLoop } from "./loop.ts";
import { SessionBus } from "./loop/events.ts";
import type { Stream } from "./loop/round.ts";
import { requestBody } from "./provider/url.ts";
import { PermissionGate } from "./permission.ts";
import { createToolRegistry } from "./tools/index.ts";

const BUILTINS = [
	"read",
	"write",
	"edit",
	"glob",
	"grep",
	"bash",
	"patch",
	"fetch",
	"search",
	"todo",
];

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

test("createToolRegistry offers every built-in tool name", () => {
	const names = createToolRegistry().names();
	expect(names).toEqual(expect.arrayContaining(BUILTINS));
	expect(names.length).toBeGreaterThanOrEqual(BUILTINS.length);
});

test("the first turn's request body carries the built-in tools", async () => {
	const bus = new SessionBus(new Store());
	const gate = new PermissionGate(bus);
	let specs: unknown[] = [];
	const stream: Stream = async function* (_wire, _messages, tools) {
		specs = [...tools];
		yield { type: "text", text: "hello" };
		yield { type: "done" };
	};
	const loop = new AgentLoop({
		bus,
		gate,
		tools: createToolRegistry(),
		stream,
		wire: () => ({ baseUrl: "https://example.test/v1", apiKey: "secret", model: "m" }),
	});
	loop.prompt({ session: "s", text: "hi", worktree: "/tmp/wt", items: [] });
	await waitFor(() => specs.length > 0);
	const body = JSON.parse(requestBody("m", [], specs)) as {
		stream: boolean;
		tools?: { function: { name: string } }[];
	};
	expect(body.stream).toBe(true);
	expect(body.tools?.length).toBeGreaterThan(0);
	expect(body.tools?.map((tool) => tool.function.name)).toEqual(
		expect.arrayContaining(BUILTINS),
	);
});
