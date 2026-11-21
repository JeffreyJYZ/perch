// Shared page-only harness for the review-pane lanes: a fake bridge and a
// transcript host. No app, no network.
import { all, find, make } from "./test-dom.js";
import { createReviewPane } from "./review-pane.js";

export const settle = () => Bun.sleep(0);

export function harness(answer, activeId = "s1", extra = {}) {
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
	let id = activeId;
	const ctx = {
		state: {
			get(key) {
				return key === "activeId" ? id : undefined;
			},
		},
		subscribe(fn) {
			subs.add(fn);
			return () => subs.delete(fn);
		},
		invoke: async (name, args) => {
			calls.push({ name, args });
			if (name === "diff") {
				if (answer instanceof Error) throw answer;
				return answer;
			}
			if (name === "git.status") return { ok: true, repo: extra.repo ?? false };
			if (name === "review.comments") return { ok: true, comments: extra.comments ?? [] };
			if (name === "git.init") return extra.init ?? { ok: true };
			return undefined;
		},
	};
	const pane = createReviewPane({ ctx, doc });
	return {
		doc, pane, calls, main, transcript,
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
