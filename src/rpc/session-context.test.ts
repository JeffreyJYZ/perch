import { expect, test } from "bun:test";
import {
	forgetContext,
	rememberRequest,
	sessionContext,
	sessionContextCommand,
} from "./session-context.ts";

const goal = "Session goal: ship the thing";

test("a turn with a goal puts the goal line in system and keeps message order and roles", () => {
	rememberRequest("s1", [
		{ role: "system", content: goal },
		{ role: "user", content: "hello" },
		{ role: "assistant", content: "hi" },
		{ role: "tool", content: "done" },
	]);
	expect(sessionContext("s1")).toEqual({
		ok: true,
		system: [goal],
		messages: [
			{ role: "user", text: "hello" },
			{ role: "assistant", text: "hi" },
			{ role: "tool", text: "done" },
		],
	});
	forgetContext("s1");
});

test("an unknown or never-run session answers empty arrays, never a refusal", () => {
	expect(sessionContext("never-ran")).toEqual({ ok: true, system: [], messages: [] });
	expect(sessionContext(undefined)).toEqual({ ok: true, system: [], messages: [] });
	expect(sessionContextCommand({})).toEqual({ ok: true, system: [], messages: [] });
	expect(sessionContextCommand({ id: "never-ran" })).toEqual({
		ok: true, system: [], messages: [],
	});
});

test("text parts are kept, image parts are not, and no key or header reaches the answer", () => {
	rememberRequest("s2", [
		{ role: "system", content: goal },
		{
			role: "user",
			content: [
				{ type: "text", text: "look here" },
				{ type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
			],
		},
	]);
	const answer = sessionContext("s2");
	expect(answer.messages).toEqual([{ role: "user", text: "look here" }]);
	const json = JSON.stringify(answer);
	for (const secret of ["sk-secret", "Authorization", "base64", "apiKey", "headers"]) {
		expect(json).not.toContain(secret);
	}
	forgetContext("s2");
});

test("the page gets a copy: mutating an answer cannot change the next read", () => {
	rememberRequest("s3", [{ role: "user", content: "first" }]);
	const one = sessionContext("s3");
	one.system.push("injected");
	one.messages[0]!.text = "changed";
	expect(sessionContext("s3")).toEqual({
		ok: true, system: [], messages: [{ role: "user", text: "first" }],
	});
	forgetContext("s3");
	expect(sessionContext("s3")).toEqual({ ok: true, system: [], messages: [] });
});
