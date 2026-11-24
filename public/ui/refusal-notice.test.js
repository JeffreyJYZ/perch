// Refusals render as a designed notice, never a raw bridge sentence.
import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";
import { refusalFor, renderRefusal } from "./refusal-notice.js";

test("a provider-key refusal becomes a title, reason and one fixing action", () => {
	const notice = refusalFor("model.list refused: provider key is not set");
	expect(notice.title).toBe("No provider key");
	expect(notice.reason).toBe("provider key is not set");
	expect(notice.action).toBe("Open settings");
	expect(notice.raw).toContain("refused:");
});

test("other refused and is-not-set strings get the same recipe", () => {
	for (const raw of [
		"about.get refused: offline",
		"server.token refused: the server is not running",
		"worktree.branch is not set",
	]) {
		const notice = refusalFor(raw);
		expect(notice.title).toBeTruthy();
		expect(notice.reason).not.toContain("refused:");
		expect(notice.action).toBe("Open settings");
	}
});

test("rendered notice hides the raw string and its action opens settings", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	const commands = [];
	try {
		const host = make("div");
		const box = renderRefusal(host, refusalFor("model.list refused: provider key is not set"), {
			command(name) { commands.push(name); },
		});
		const shown = textOf(box);
		expect(shown).toContain("No provider key");
		expect(shown).toContain("provider key is not set");
		expect(shown).not.toContain("refused:");
		expect(box.children.map((node) => node.className)).toEqual([
			"notice-title", "notice-reason", "notice-action",
		]);
		findAction(box).click();
		expect(commands).toEqual(["settings.open"]);
	} finally {
		globalThis.document = saved;
	}
});

function findAction(node) {
	return node.children.find((kid) => kid.className === "notice-action");
}
