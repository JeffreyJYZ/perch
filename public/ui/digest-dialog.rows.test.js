// A quiet day still shows its date; a busy day shows the header's number vocabulary.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { INACTIVE_LINE, drawDays } from "./digest-dialog.js";
import { quietRunLabel } from "./digest-range.js";
import { compact, formatCost } from "./usage-format.js";

const CSS = readFileSync(new URL("./digest-dialog.css", import.meta.url), "utf8");
function rule(selector) {
	const clean = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
	const blocks = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
	const hit = blocks.find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

function render(days) {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const body = make("div");
		drawDays(globalThis.document, body, days);
		return body;
	} finally {
		globalThis.document = previous;
	}
}

test("an inactive day renders exactly one summary line and no zero rows", () => {
	const body = render([
		{ date: "2026-01-02", sessions: 0, userTurns: 0, assistantTurns: 0 },
	]);
	const days = all(body, "digest-day");
	expect(days).toHaveLength(1);
	expect(all(body, "digest-row")).toHaveLength(0);
	expect(all(days[0], "digest-empty").map(textOf)).toEqual([INACTIVE_LINE + "."]);
	expect(textOf(days[0])).toBe(`2026-01-02${INACTIVE_LINE}.`);
});

test("three or more inactive days collapse into one range line", () => {
	const days = ["2026-11-30", "2026-11-29", "2026-11-25"].map((date) => ({
		date, sessions: 0, userTurns: 0, assistantTurns: 0,
	}));
	const body = render(days);
	const lines = all(body, "digest-empty").map(textOf);
	expect(all(body, "digest-day")).toHaveLength(0);
	expect(all(body, "digest-row")).toHaveLength(0);
	expect(lines).toEqual([quietRunLabel(days.map((day) => day.date), INACTIVE_LINE)]);
	expect(lines[0]).toBe("No activity · 25–30 Nov");
});

test("quiet range labels handle a month boundary", () => {
	expect(quietRunLabel(["2026-12-02", "2026-11-30"], INACTIVE_LINE))
		.toBe("No activity · 30 Nov – 2 Dec");
});

test("a day with activity keeps its breakdown beside a quiet day", () => {
	const busy = {
		date: "2026-01-03", sessions: 2, userTurns: 3, assistantTurns: 4,
		tokensIn: 118400, tokensOut: 2400, cost: 0.42,
	};
	const body = render([{ date: "2026-01-04", sessions: 0 }, busy]);
	const days = all(body, "digest-day");
	expect(days).toHaveLength(2);
	expect(all(days[0], "digest-empty").map(textOf)).toEqual([INACTIVE_LINE + "."]);
	expect(all(days[0], "digest-row")).toHaveLength(0);
	expect(all(days[1], "digest-row").map(textOf)).toEqual([
		"sessions2", "user turns3", "assistant turns4",
		`tokens in${compact(busy.tokensIn)}`,
		`tokens out${compact(busy.tokensOut)}`,
		`cost${formatCost(busy.cost)}`,
	]);
});

test("per-day token and cost strings match the shared header formatter", () => {
	const values = { date: "2026-01-05", tokensIn: 118400, tokensOut: 2400, cost: 0.42 };
	const rows = all(render([values]), "digest-row").map(textOf);
	expect(rows).toContain(`tokens in${compact(values.tokensIn)}`);
	expect(rows).toContain(`tokens out${compact(values.tokensOut)}`);
	expect(rows).toContain(`cost${formatCost(values.cost)}`);
});

test("the gap below the last row uses spacing tokens, not a one-off pixel value", () => {
	expect(rule(".digest-day")).toContain("padding: var(--p-space-2) 0 var(--p-space-1)");
	expect(rule(".digest-dialog-body")).toContain("padding-block-end: var(--p-space-1)");
	expect(rule(".digest-more")).toContain("margin-block: var(--p-space-1) var(--p-space-4)");
});
