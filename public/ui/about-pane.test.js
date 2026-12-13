// What the About pane draws from the backend's answer: every value, the rows that
// carry them, and how the path column renders long and short strings.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, textOf } from "./test-dom.js";
import { INFO, flush, harness, rowText } from "./about-pane.harness.js";

test("About draws every backend value after the bridge is ready", async () => {
	const h = harness();
	try {
		await flush();
		expect(h.calls).toEqual(["about.get"]);
		expect(textOf(find(h.root, "about"))).toContain("perch-crust");
		expect(textOf(find(h.root, "about"))).toContain("0.2.6");
		expect(textOf(find(h.root, "about"))).toContain("vendor/model");
		expect(textOf(find(h.root, "about"))).toContain("/tmp/perch-data/logs/app.jsonl");
	} finally {
		h.restore();
	}
});

test("the contributors row is present", async () => {
	const h = harness();
	try {
		await flush();
		expect(find(h.root, "about-contributors")).not.toBeNull();
		expect(rowText(h, "about-contributors")).toContain("JeffreyJYZ");
	} finally {
		h.restore();
	}
});

test("third-party row carries the crust version about.get returned, not a literal", async () => {
	const h = harness({ info: { ...INFO, crustVersion: "7.7.7" } });
	try {
		await flush();
		const t = rowText(h, "about-third-party");
		expect(t).toContain("7.7.7");
		expect(t).toContain("(MIT)");
		expect(t).toContain("Bun runtime (MIT)");
		expect(t).not.toContain("0.2.6");
	} finally {
		h.restore();
	}
});

test("an empty model reads No model selected, never a bare dash", async () => {
	// The composer's empty-model label uses the same sentence in both places.
	const composer = readFileSync(new URL("./composer-dom.js", import.meta.url), "utf8");
	expect(composer).toContain("No model selected");
	for (const model of [undefined, null, ""]) {
		const h = harness({ info: { ...INFO, model } });
		try {
			await flush();
			const row = all(h.root, "about-row").find((node) => textOf(find(node, "about-label")) === "Model");
			expect(row).toBeTruthy();
			expect(textOf(find(row, "about-value"))).toBe("No model selected");
		} finally {
			h.restore();
		}
	}
});

test("a missing crust version is dropped, never printed as undefined", async () => {
	for (const crustVersion of [undefined, null, ""]) {
		const h = harness({ info: { ...INFO, crustVersion } });
		try {
			await flush();
			const t = rowText(h, "about-third-party");
			expect(t).not.toContain("undefined");
			expect(t).not.toContain("null");
			expect(t).toContain("(MIT)");
		} finally {
			h.restore();
		}
	}
});

test("a long path wraps at segment breaks instead of eliding; title and Copy keep the full string", async () => {
	const css = readFileSync(new URL("./about-pane.css", import.meta.url), "utf8");
	const at = css.indexOf(".about-copy .about-value {");
	const rule = css.slice(at, css.indexOf("}", at) + 1);
	expect(rule).toContain("white-space: normal");
	expect(rule).toContain("overflow-wrap: anywhere");
	expect(rule).not.toContain("ellipsis");
	const h = harness();
	try {
		await flush();
		const path = all(h.root, "about-value").find((node) => textOf(node).includes("/tmp/perch-data"));
		expect(path).toBeTruthy();
		expect(textOf(path)).toBe(INFO.dataDir);
		expect(textOf(path)).not.toContain("…");
		expect(path.getAttribute("title")).toBe(INFO.dataDir);
		expect(path.getAttribute("data-copy")).toBe(INFO.dataDir);
		// One wbr after every segment but the last: breaks land on boundaries.
		expect(path.children.filter((kid) => kid.tagName === "wbr").length).toBe(INFO.dataDir.split("/").length - 1);
	} finally {
		h.restore();
	}
});

test("a short path is not truncated: its full text renders unchanged", async () => {
	const h = harness({ info: { ...INFO, dataDir: "/data" } });
	try {
		await flush();
		const path = all(h.root, "about-value").find((node) => node.getAttribute("title") === "/data");
		expect(path).toBeTruthy();
		expect(textOf(path)).toBe("/data");
		expect(textOf(path)).not.toContain("…");
	} finally {
		h.restore();
	}
});
