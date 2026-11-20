import { expect, test } from "bun:test";
import type { AgentEvent, Attachment, Poll } from "../../protocol.ts";
import { PermissionGate } from "../permission.ts";
import type { Stream } from "./round.ts";
import { runTurn } from "./turn.ts";
import { SessionBus } from "./events.ts";
import { ToolRegistry } from "../tools/registry.ts";

const shot: Attachment = { name: "shot.png", mediaType: "image/png", bytes: "QUJDREVGR0g=" };
const WIRE = { baseUrl: "https://api.test/v1", apiKey: "k", model: "acme/vision" };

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

function harness(listed: { id: string; name: string; vision?: boolean }[] = [
	{ id: WIRE.model, name: "v", vision: true },
]) {
	const store = new Store();
	const bus = new SessionBus(store);
	const gate = new PermissionGate(bus);
	const tools = new ToolRegistry();
	const seen: unknown[][] = [];
	const stream: Stream = async function* (_wire, messages) {
		seen.push([...messages]);
		yield { type: "text", text: "ok" };
		yield { type: "done" };
	};
	const finishes: boolean[] = [];
	const run = (extra: { attachments?: Attachment[]; text?: string } = {}) =>
		runTurn({
			session: "s",
			worktree: "/tmp/wt",
			text: extra.text ?? "look",
			items: [],
			attachments: extra.attachments,
			wire: () => WIRE,
			stream,
			tools,
			gate,
			bus,
			signal: new AbortController().signal,
			finish: (cancelled) => finishes.push(cancelled),
			listModels: async () => listed,
		});
	const notes = () =>
		(store.logs.get("s") ?? [])
			.filter((event) => event.type === "note")
			.map((event) => (event.type === "note" ? event.text : ""));
	return { store, bus, seen, finishes, run, notes };
}

test("an image reaches the request intact; the log keeps a byte count, never the payload", async () => {
	const h = harness();
	await h.run({ attachments: [shot] });
	expect(h.seen[0]?.at(-1)).toEqual({
		role: "user",
		content: [
			{ type: "text", text: "look" },
			{ type: "image_url", image_url: { url: "data:image/png;base64,QUJDREVGR0g=" } },
		],
	});
	const note = h.notes().join("\n");
	expect(note).toContain('"name":"shot.png"');
	expect(note).toContain('"mediaType":"image/png"');
	expect(note).toContain('"bytes":8');
	const log = JSON.stringify(h.store.logs.get("s"));
	expect(log).not.toContain("QUJDREVGR0g=");
	expect(log).not.toContain("data:image");
});

test("a text-only turn still sends a plain string", async () => {
	const h = harness();
	await h.run();
	expect(h.seen[0]).toEqual([{ role: "user", content: "look" }]);
});

test("an image with no text is a valid prompt", async () => {
	const h = harness();
	await h.run({ text: "", attachments: [shot] });
	expect(h.seen[0]?.at(-1)).toEqual({
		role: "user",
		content: [
			{ type: "text", text: "" },
			{ type: "image_url", image_url: { url: "data:image/png;base64,QUJDREVGR0g=" } },
		],
	});
});

for (const [label, listed] of [
	["false", [{ id: WIRE.model, name: "v", vision: false }]],
	["absent", [{ id: WIRE.model, name: "v" }]],
] as const) {
	test(`vision ${label} refuses before any request`, async () => {
		const h = harness([...listed]);
		await h.run({ attachments: [shot] });
		expect(h.seen).toHaveLength(0);
		expect(h.notes()).toContain(
			'Images need a model whose provider states vision support; "acme/vision" does not state it.',
		);
		expect(h.finishes).toEqual([false]);
	});
}
