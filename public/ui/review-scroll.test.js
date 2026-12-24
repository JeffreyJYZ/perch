// A fresh review mount starts both scroll boxes at zero, in either theme.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { createReviewPane } from "./review-pane.js";

function harness(theme) {
	const previous = globalThis.document;
	const head = make("head");
	const body = make("body");
	const html = make("html");
	html.dataset.theme = theme;
	const transcript = make("div");
	transcript.id = "transcript";
	transcript.className = "transcript";
	const main = make("main");
	main.className = "main";
	main.append(transcript);
	body.append(main);
	const doc = { createElement: make, head, body, documentElement: html, getElementById: (id) => (id === "transcript" ? transcript : null) };
	globalThis.document = doc;
	return {
		doc, transcript, main,
		restore: () => { globalThis.document = previous; },
	};
}

for (const theme of ["dark", "light"]) {
	test(`mounting with the dock open leaves both scroll boxes at 0 in ${theme}`, async () => {
		const h = harness(theme);
		const pane = createReviewPane({
			doc: h.doc,
			ctx: {
				state: { get: () => null },
				subscribe: () => () => {},
				invoke: async () => ({ ok: true, files: [] }),
			},
		});
		try {
			h.transcript.scrollTop = 168;
			h.main.scrollTop = 96;
			await pane.open();
			expect(h.transcript.scrollTop).toBe(0);
			expect(h.main.scrollTop).toBe(0);

			h.transcript.scrollTop = 200;
			h.main.scrollTop = 120;
			await pane.close();
			await pane.open();
			expect(h.transcript.scrollTop).toBe(0);
			expect(h.main.scrollTop).toBe(0);
		} finally {
			h.restore();
		}
	});
}
