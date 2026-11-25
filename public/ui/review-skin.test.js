// Wave 93i review skin: DOM states, transcript diff reuse and one stable link.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { panesHarness } from "./panes2.harness.js";
import { renderReview, STYLE_HREF, STYLE_ID, stylesheet } from "./review-skin.js";

const CSS = readFileSync(new URL("./review.css", import.meta.url), "utf8");
const tokenOnly = (source) => {
	expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(source).not.toMatch(/\d+px\b/);
	expect(source).not.toMatch(/box-shadow|text-shadow/);
};

test("two review mounts leave one id'd stylesheet link", () => {
	const h = panesHarness();
	try {
		renderReview(h.root, {});
		renderReview(h.root, { files: [{ path: "a.ts", diff: "+x" }] });
		expect(h.links().length).toBe(1);
		expect(h.links()[0].id).toBe(STYLE_ID);
		expect(h.links()[0].getAttribute("href")).toBe(STYLE_HREF);
		expect(stylesheet).toEqual({ id: STYLE_ID, href: STYLE_HREF });
	} finally {
		h.restore();
	}
});

test("review empty state says why and offers one accent outline action", () => {
	const h = panesHarness();
	const opened = [];
	try {
		renderReview(h.root, { onOpen: () => opened.push("session.new") });
		expect(find(h.root, "rv-empty")).not.toBeNull();
		expect(textOf(h.root)).toContain("No changes in this session yet. Run a turn to see changes here.");
		expect(all(h.root, "rv-action")).toHaveLength(1);
		const action = find(h.root, "rv-action");
		expect(textOf(action)).toBe("Open a session");
		const rule = CSS.slice(CSS.indexOf(".rv-action {"), CSS.indexOf("}", CSS.indexOf(".rv-action {")));
		expect(rule).toContain("border: var(--p-hairline) solid var(--p-accent)");
		expect(rule).toContain("background: none");
		action.click();
		expect(opened).toEqual(["session.new"]);
	} finally {
		h.restore();
	}
});

test("review refusal shows the backend reason and one action", () => {
	const h = panesHarness();
	try {
		renderReview(h.root, { reason: "session not found" });
		expect(find(h.root, "rv-refusal")).not.toBeNull();
		expect(textOf(h.root)).toContain("session not found");
		expect(all(h.root, "rv-action")).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("file rows reuse the transcript diff classes and carry accept/reject", () => {
	const h = panesHarness();
	const diff = "@@ -1 +1 @@\n-old line\n+new line\n unchanged";
	try {
		renderReview(h.root, { files: [{ path: "src/app.ts", diff }] });
		expect(all(h.root, "rv-file")).toHaveLength(1);
		expect(textOf(h.root)).toContain("src/app.ts");
		expect(textOf(find(h.root, "trs-add-count"))).toBe("+1");
		expect(textOf(find(h.root, "trs-del-count"))).toBe("−1");
		expect(all(h.root, "trs-diff-add")).toHaveLength(1);
		expect(all(h.root, "trs-diff-del")).toHaveLength(1);
		expect(all(h.root, "trs-diff-hunk")).toHaveLength(1);
		expect(all(h.root, "trs-diff-glyph").length).toBeGreaterThan(0);
		expect(all(h.root, "rv-accept")).toHaveLength(1);
		expect(all(h.root, "rv-reject")).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("accept and reject call back with the file path", () => {
	const h = panesHarness();
	const accepted = [];
	const rejected = [];
	try {
		renderReview(h.root, {
			files: [{ path: "a.ts", diff: "+x" }],
			onAccept: (path) => accepted.push(path),
			onReject: (path) => rejected.push(path),
		});
		find(h.root, "rv-accept").fire("click");
		find(h.root, "rv-reject").fire("click");
		expect(accepted).toEqual(["a.ts"]);
		expect(rejected).toEqual(["a.ts"]);
	} finally {
		h.restore();
	}
});

test("review stylesheet has no hex or px literals and does not fork diff tints", () => {
	tokenOnly(CSS);
	expect(CSS).toContain(".trs-diff-body");
	expect(CSS).not.toContain(".trs-diff-add {");
	expect(CSS).not.toContain(".trs-diff-del {");
	expect(CSS).not.toContain(".trs-diff-hunk {");
});
