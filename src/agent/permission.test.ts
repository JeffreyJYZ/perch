import { expect, test } from "bun:test";
import type { AgentEvent } from "../protocol.ts";
import { PermissionGate } from "./permission.ts";
import type { EventInput } from "./loop/events.ts";

type Emission = { session: string; input: EventInput };
class Sink {
	readonly events: Emission[] = [];
	emit(session: string, input: EventInput): AgentEvent {
		this.events.push({ session, input });
		return { ...input, seq: this.events.length, at: 0 } as AgentEvent;
	}
}

test("once answers exactly one pending call", async () => {
	const sink = new Sink();
	const gate = new PermissionGate(sink);
	const asked = gate.ask("s", { id: "c1", tool: "write", target: "a.txt" });
	expect(sink.events[0]?.input.type).toBe("permission");
	expect(gate.answer("c1", "once")).toBe(true);
	expect(await asked).toBe("once");
	expect(gate.answer("c1", "once")).toBe(false);
	const second = gate.ask("s", { id: "c2", tool: "write" });
	expect(gate.answer("c2", "reject")).toBe(true);
	expect(await second).toBe("reject");
});

test("session is per tool and per session, never global", async () => {
	const gate = new PermissionGate(new Sink());
	const first = gate.ask("a", { id: "c1", tool: "bash" });
	gate.answer("c1", "session");
	expect(await first).toBe("session");
	expect(gate.allowed("a", "bash")).toBe(true);
	expect(gate.allowed("a", "write")).toBe(false);
	expect(gate.allowed("b", "bash")).toBe(false);
	expect(await gate.ask("a", { id: "c2", tool: "bash" })).toBe("once");
});

test("cancel resolves every pending approval for that session", async () => {
	const sink = new Sink();
	const gate = new PermissionGate(sink);
	const one = gate.ask("a", { id: "c1", tool: "write" });
	const other = gate.ask("b", { id: "c2", tool: "write" });
	gate.cancel("a");
	expect(await one).toBe("reject");
	expect(gate.answer("c2", "once")).toBe(true);
	expect(await other).toBe("once");
	expect(sink.events.filter((e) => e.input.type === "permission-resolved")).toHaveLength(2);
});
