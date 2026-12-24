// The invoke boundary turns a bridge error into the app's own sentence: crust wraps a handler
// throw with the plumbing that carried it, and that text is not the failure.
import { expect, test } from "bun:test";
import { appSentence } from "./app-bridge.js";

test("the handler wrapper and its origin note are stripped", () => {
	const raw =
		"app.invoke plugin handler threw: provider key is not set (the error came from the handler, not the bridge)";
	expect(appSentence(raw)).toBe("provider key is not set");
});

test("a sentence that was never wrapped is unchanged", () => {
	expect(appSentence("unknown-command: app.nope")).toBe("unknown-command: app.nope");
	expect(appSentence("")).toBe("");
});

test("a wrapped message with parentheses inside keeps them", () => {
	const raw =
		'app.invoke plugin handler threw: "a.ts" is not a file (it is a directory) (the error came from the handler, not the bridge)';
	expect(appSentence(raw)).toBe('"a.ts" is not a file (it is a directory)');
});
