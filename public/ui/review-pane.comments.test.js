// Comment popover and two-press Git init on the review pane. Page-only: a fake
// bridge records calls, no app, no network, no git spawn.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { createReviewPane } from "./review-pane.js";

const FILES = [{ path: "a.ts", diff: "+new" }];
const settle = () => Bun.sleep(0);

function harness(opts = {}) {
	const previous = globalThis.document;
	const doc = { createElement: make, head: make("head"), body: make("body") };
	const main = make("main");
	const transcript = make("div");
	transcript.id = "transcript";
	transcript.className = "transcript";
	const composer = make("div");
	composer.id = "composer";
	main.append(transcript, composer);
	transcript.parentNode = main;
	composer.parentNode = main;
	doc.body.append(main);
	doc.getElementById = (id) => (id === "transcript" ? transcript : id === "composer" ? composer : null);
	globalThis.document = doc;

	const calls = [];
	const subs = new Set();
	let id = "s1";
	const ctx = {
		state: { get: (key) => (key === "activeId" ? id : undefined) },
		subscribe(fn) {
			subs.add(fn);
			return () => subs.delete(fn);
		},
		invoke: async (name, args) => {
			calls.push({ name, args });
			if (name === "diff") return { ok: true, files: FILES };
			if (name === "git.status") return { ok: true, repo: opts.repo ?? false };
			if (name === "review.comments") {
				if (args.op === "add") {
					const next = [...(opts.existing ?? []), { text: args.text, at: 9 }];
					return { ok: true, comments: next };
				}
				return { ok: true, comments: opts.existing ?? [] };
			}
			if (name === "git.init") return opts.init ?? { ok: true };
			return undefined;
		},
	};
	const pane = createReviewPane({ ctx, doc });
	return {
		doc,
		pane,
		calls,
		rows: () => all(find(doc.body, "review-pane"), "rp-file"),
		switchTo(next) {
			id = next;
			for (const fn of Array.from(subs)) fn(["activeId"]);
		},
		restore() {
			globalThis.document = previous;
		},
	};
}

test("each file row has a comment control with a count and a hidden textarea", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const toggle = find(h.doc.body, "rp-comment");
		const pop = find(h.doc.body, "rp-comment-pop");
		expect(textOf(toggle)).toBe("0 comments");
		expect(toggle.getAttribute("aria-expanded")).toBe("false");
		expect(pop.hidden).toBe(true);
		toggle.click();
		expect(pop.hidden).toBe(false);
		expect(toggle.getAttribute("aria-expanded")).toBe("true");
		expect(find(h.doc.body, "rp-comment-input")).not.toBe(null);
	} finally {
		h.restore();
	}
});

test("Enter adds a comment, redraws the count and closes the popover", async () => {
	const h = harness();
	try {
		await h.pane.open();
		find(h.doc.body, "rp-comment").click();
		const area = find(h.doc.body, "rp-comment-input");
		area.value = "  looks good  ";
		area.fire("keydown", { key: "Enter" });
		await settle();
		expect(h.calls).toContainEqual({
			name: "review.comments",
			args: { id: "s1", path: "a.ts", op: "add", text: "looks good" },
		});
		expect(textOf(find(h.doc.body, "rp-comment-label"))).toBe("1 comments");
		expect(area.value).toBe("");
		expect(find(h.doc.body, "rp-comment-pop").hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("Escape cancels a draft and an empty Enter adds nothing", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const toggle = find(h.doc.body, "rp-comment");
		toggle.click();
		const area = find(h.doc.body, "rp-comment-input");
		area.value = "draft";
		area.fire("keydown", { key: "Escape" });
		expect(area.value).toBe("");
		expect(find(h.doc.body, "rp-comment-pop").hidden).toBe(true);
		expect(h.calls.some((call) => call.args.op === "add")).toBe(false);

		toggle.click();
		area.fire("keydown", { key: "Enter" });
		await settle();
		expect(h.calls.some((call) => call.args.op === "add")).toBe(false);
		expect(find(h.doc.body, "rp-comment-pop").hidden).toBe(false);
	} finally {
		h.restore();
	}
});

test("Create Git repo appears only with no repo and needs a second press", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const host = find(h.doc.body, "rp-git");
		const button = find(h.doc.body, "rp-git-init");
		expect(host.hidden).toBe(false);
		button.click();
		expect(h.calls.some((call) => call.name === "git.init")).toBe(false);
		expect(button.getAttribute("aria-pressed")).toBe("true");
		button.click();
		await settle();
		expect(h.calls.filter((call) => call.name === "git.init")).toHaveLength(1);
		expect(button.getAttribute("aria-pressed")).toBe("false");
	} finally {
		h.restore();
	}
});

test("a session that already has a repository hides the control", async () => {
	const h = harness({ repo: true });
	try {
		await h.pane.open();
		expect(find(h.doc.body, "rp-git").hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("a session switch disarms a pending Create Git repo confirmation", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const button = find(h.doc.body, "rp-git-init");
		button.click();
		expect(button.getAttribute("aria-pressed")).toBe("true");
		h.switchTo("s2");
		await settle();
		button.click();
		await settle();
		expect(h.calls.some((call) => call.name === "git.init")).toBe(false);
	} finally {
		h.restore();
	}
});
