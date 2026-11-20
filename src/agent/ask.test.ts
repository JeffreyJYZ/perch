import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import * as sessions from "../store/session.ts";
import { ask, ASK_SYSTEM } from "./ask.ts";
import { itemsToMessages } from "./loop/messages.ts";
import { auth, capture, WIRE } from "./provider/testing.ts";
import { requestBody } from "./provider/url.ts";

const realFetch = globalThis.fetch;
let fake: ReturnType<typeof capture>;
let data: string;

function reply(text: string): Response {
	return Response.json({ choices: [{ message: { role: "assistant", content: text } }] });
}

async function messageOf(run: Promise<unknown>): Promise<string> {
	try {
		await run;
		return "";
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
}

beforeEach(() => {
	fake = capture();
	data = mkdtempSync(join(tmpdir(), "perch-ask-"));
	setDataDir(data);
});
afterEach(() => {
	fake.restore(realFetch);
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

test("one completion carries exactly the system line and the question", async () => {
	fake.install(async () => reply("4"));
	const got = await ask({ id: "s1", text: "  What is 2+2?  ", wire: () => WIRE });
	expect(got).toEqual({ ok: true, text: "4" });
	expect(fake.calls.length).toBe(1);
	const call = fake.calls[0]!;
	expect(call.url).toBe("https://api.test/v1/chat/completions");
	expect(auth(call.init).authorization).toBe("Bearer SECRET-KEY");
	expect(JSON.parse(String(call.init?.body))).toEqual({
		model: "m1",
		messages: [
			{ role: "system", content: ASK_SYSTEM },
			{ role: "user", content: "What is 2+2?" },
		],
		stream: false,
	});
});

test("the answer is a note, so the next turn's body carries none of it", async () => {
	const id = sessions.create(process.cwd(), "ask").id;
	sessions.append(id, {
		seq: 0,
		at: 0,
		type: "item",
		item: { kind: "user", text: "the real prompt" },
	});
	fake.install(async () => reply("a side answer"));
	const got = await ask({ id, text: "secret side question", wire: () => WIRE });
	expect(got.text).toBe("a side answer");
	const items = sessions.open(id).items;
	const stored = JSON.stringify(items);
	expect(stored.includes("secret side question")).toBe(false);
	expect(stored.includes("a side answer")).toBe(false);
	const next = requestBody(WIRE.model, [...itemsToMessages(items), { role: "user", content: "next" }], []);
	expect(next.includes("secret side question")).toBe(false);
	expect(next.includes("a side answer")).toBe(false);
	expect(next.includes("the real prompt")).toBe(true);
});

test("each refusal is the exact sentence", async () => {
	expect(await messageOf(ask({ id: "", text: "q", wire: () => WIRE }))).toBe(
		"ask needs a session id",
	);
	expect(await messageOf(ask({ id: "s1", text: "  ", wire: () => WIRE }))).toBe(
		"ask needs a question",
	);
	expect(
		await messageOf(ask({ id: "s1", text: "q", wire: () => ({ ...WIRE, model: "" }) })),
	).toBe("ask needs a model and a key");
	expect(
		await messageOf(ask({ id: "s1", text: "q", wire: () => ({ ...WIRE, apiKey: "" }) })),
	).toBe("ask needs a model and a key");
	expect(
		await messageOf(
			ask({
				id: "s1",
				text: "q",
				wire: () => {
					throw new Error("provider key is not set");
				},
			}),
		),
	).toBe("ask needs a model and a key");
	expect(fake.calls.length).toBe(0);
});

test("a 401 body becomes the ask failed line, cut to 120 characters", async () => {
	fake.install(async () => new Response("x".repeat(200), { status: 401 }));
	expect(await messageOf(ask({ id: "s1", text: "q", wire: () => WIRE }))).toBe(
		`ask failed: 401 ${"x".repeat(120)}`,
	);
	expect(fake.calls.length).toBe(1);
});
